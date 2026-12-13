"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { TIMING } from "@/lib/game/config";
import type { PublicState, RoomView } from "@/lib/game/types";
import { api, ApiError, type SubmitResultDto } from "./api";
import { recordServerTime, toLocalTime } from "./clock";
import { clearSession, loadSession, saveSession, type RoomSession } from "./profile";
import { browserSupabase } from "./supabase";

export type RoomStatus = "loading" | "needs_join" | "in_room" | "not_found" | "error";

export interface UseRoom {
  status: RoomStatus;
  view: RoomView | null;
  error: string | null;
  /** True while the realtime link or heartbeats are failing. */
  reconnecting: boolean;
  join: (name: string, avatar: string) => Promise<void>;
  act: (action: Record<string, unknown>) => Promise<SubmitResultDto | null>;
  leave: () => Promise<void>;
}

/**
 * Connects a browser to a room:
 *   - restores the player's session from localStorage (refresh-safe),
 *   - subscribes to realtime updates (Supabase Realtime, or SSE in dev),
 *   - sends heartbeats (presence) and "ticks" at server-side deadlines,
 *   - keeps a server clock offset for synchronized countdowns.
 */
export function useRoom(code: string): UseRoom {
  const [status, setStatus] = useState<RoomStatus>("loading");
  const [view, setView] = useState<RoomView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reconnecting, setReconnecting] = useState(false);
  const sessionRef = useRef<RoomSession | null>(null);
  const viewRef = useRef<RoomView | null>(null);
  const failuresRef = useRef(0);

  const applyView = useCallback((next: RoomView) => {
    const cur = viewRef.current;
    // Ignore stale snapshots (responses can arrive out of order).
    if (cur && next.room.version < cur.room.version) return;
    viewRef.current = next;
    setView(next);
  }, []);

  const refresh = useCallback(async () => {
    const sentAt = Date.now();
    try {
      const v = await api.getRoom(code, sessionRef.current);
      recordServerTime(v.serverNow, sentAt, Date.now());
      failuresRef.current = 0;
      setReconnecting(false);
      if (!v.me) {
        if (sessionRef.current) clearSession(code);
        sessionRef.current = null;
        viewRef.current = v;
        setView(v);
        setStatus("needs_join");
        return;
      }
      applyView(v);
      setStatus("in_room");
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        setStatus("not_found");
        setError(e.message);
      } else if (!viewRef.current) {
        setStatus("error");
        setError(e instanceof Error ? e.message : "Could not load room.");
      } else {
        setReconnecting(true);
      }
    }
  }, [code, applyView]);

  const applyPublic = useCallback(
    (pub: PublicState) => {
      const cur = viewRef.current;
      if (!cur || pub.version <= cur.room.version) return;
      const roundChanged = pub.round?.number !== cur.room.round?.number || pub.phase !== cur.room.phase;
      applyView({ ...cur, room: pub });
      // Public updates don't carry private data (my letter / attempts) — resync on phase changes.
      if (roundChanged && sessionRef.current) void refresh();
    },
    [applyView, refresh],
  );

  const act = useCallback(
    async (action: Record<string, unknown>) => {
      const session = sessionRef.current;
      if (!session) return null;
      const sentAt = Date.now();
      try {
        const res = await api.action(code, session, action);
        recordServerTime(res.view.serverNow, sentAt, Date.now());
        failuresRef.current = 0;
        setReconnecting(false);
        if (!res.view.me) {
          clearSession(code);
          sessionRef.current = null;
          viewRef.current = res.view;
          setView(res.view);
          setStatus("needs_join");
        } else {
          applyView(res.view);
        }
        return res.result;
      } catch (e) {
        if (e instanceof ApiError && e.code === "not_in_room") {
          clearSession(code);
          sessionRef.current = null;
          setStatus("needs_join");
          void refresh();
        } else if (e instanceof ApiError && e.status === 404) {
          setStatus("not_found");
          setError(e.message);
        } else if (e instanceof ApiError && e.status === 0) {
          failuresRef.current += 1;
          if (failuresRef.current >= 2) setReconnecting(true);
        }
        throw e;
      }
    },
    [code, applyView, refresh],
  );

  const join = useCallback(
    async (name: string, avatar: string) => {
      const sentAt = Date.now();
      const res = await api.joinRoom(code, name, avatar, sessionRef.current);
      recordServerTime(res.view.serverNow, sentAt, Date.now());
      const session = { playerId: res.playerId, token: res.token };
      saveSession(code, session);
      sessionRef.current = session;
      viewRef.current = res.view;
      setView(res.view);
      setStatus("in_room");
    },
    [code],
  );

  const leave = useCallback(async () => {
    try {
      await act({ type: "leave" });
    } catch {}
    clearSession(code);
    sessionRef.current = null;
  }, [act, code]);

  // Initial load.
  useEffect(() => {
    sessionRef.current = loadSession(code);
    void refresh();
  }, [code, refresh]);

  const inRoom = status === "in_room";
  const realtime = view?.realtime;

  // Realtime subscription (works for spectators of the join screen too).
  useEffect(() => {
    if (!realtime || status === "not_found" || status === "loading") return;
    if (realtime === "supabase") {
      const sb = browserSupabase();
      if (!sb) return;
      const channel = sb
        .channel(`room-${code}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "lc_rooms_public", filter: `code=eq.${code}` },
          (payload) => {
            const row = payload.new as { state?: PublicState } | null;
            if (row?.state) applyPublic(row.state);
          },
        )
        .subscribe((s) => {
          if (s === "SUBSCRIBED") void refresh();
          if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") setReconnecting(true);
        });
      return () => {
        void sb.removeChannel(channel);
      };
    }
    const es = new EventSource(`/api/rooms/${encodeURIComponent(code)}/events`);
    es.onmessage = (ev) => {
      try {
        applyPublic(JSON.parse(ev.data));
      } catch {}
    };
    es.onopen = () => setReconnecting(false);
    es.onerror = () => setReconnecting(true);
    return () => es.close();
  }, [code, realtime, status, applyPublic, refresh]);

  // Heartbeats (presence + safety net if a realtime message is missed).
  useEffect(() => {
    if (!inRoom) return;
    const beat = () => void act({ type: "heartbeat" }).catch(() => {});
    const id = setInterval(beat, TIMING.heartbeatMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") beat();
    };
    const onHide = () => {
      if (sessionRef.current) api.away(code, sessionRef.current);
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", beat);
    window.addEventListener("pagehide", onHide);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", beat);
      window.removeEventListener("pagehide", onHide);
    };
  }, [inRoom, act, code]);

  // Ask the server to advance exactly when the current phase ends. The SERVER
  // decides whether the deadline has passed; this just avoids waiting for the
  // next heartbeat.
  const phaseEndsAt = view?.room.phaseEndsAt ?? null;
  useEffect(() => {
    if (!inRoom || !phaseEndsAt) return;
    const delay = Math.max(0, toLocalTime(phaseEndsAt) - Date.now() + 60);
    const id = setTimeout(() => void act({ type: "tick" }).catch(() => {}), delay);
    return () => clearTimeout(id);
  }, [inRoom, phaseEndsAt, act]);

  return { status, view, error, reconnecting, join, act, leave };
}
