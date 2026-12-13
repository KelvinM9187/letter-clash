import "server-only";
import {
  advance,
  createGame,
  GameError,
  heartbeat,
  joinGame,
  leave,
  markAway,
  newPlayer,
  requestLobby,
  selectLetter,
  setReady,
  setTargetScore,
  submitWord,
  toMe,
  toPublic,
  voteNext,
  type SubmitResult,
} from "@/lib/game/engine";
import type { GameState, PlayerState, RoomView } from "@/lib/game/types";
import { dictionary } from "./dictionary";
import { newRoomCode, newSession, normalizeRoomCode, tokenMatches } from "./session";
import { getStore } from "./store";

/**
 * Trusted game service. Every request:
 *   1. loads the authoritative state,
 *   2. advances it using the SERVER clock,
 *   3. applies the (validated) action,
 *   4. saves it with optimistic concurrency (retrying on conflicts),
 *   5. publishes the sanitised public view for Realtime subscribers.
 */

export interface Auth {
  playerId: string | null;
  token: string | null;
}

function realtimeKind(): RoomView["realtime"] {
  return getStore().kind === "supabase" ? "supabase" : "sse";
}

export function buildView(state: GameState, version: number, playerId: string | null): RoomView {
  return {
    room: toPublic(state, version),
    me: playerId ? toMe(state, playerId) : null,
    serverNow: Date.now(),
    realtime: realtimeKind(),
  };
}

function authenticate(state: GameState, auth: Auth): PlayerState {
  const p = state.seats.find((s) => s && s.id === auth.playerId);
  if (!p || !tokenMatches(auth.token, p.tokenHash)) {
    throw new GameError("not_in_room", "You are not a player in this room.", 403);
  }
  return p;
}

function parseCode(raw: string): string {
  const code = normalizeRoomCode(raw);
  if (!code) throw new GameError("not_found", "That room code doesn't look right.", 404);
  return code;
}

async function mutate<T>(
  rawCode: string,
  fn: (state: GameState, now: number) => T,
): Promise<{ state: GameState; version: number; result: T }> {
  const code = parseCode(rawCode);
  const store = getStore();
  for (let attempt = 0; attempt < 8; attempt++) {
    const rec = await store.load(code);
    if (!rec) throw new GameError("not_found", "Room not found. It may have expired.", 404);
    const original = JSON.stringify(rec.state);
    const state: GameState = JSON.parse(original);
    const now = Date.now();
    const beforePub = JSON.stringify(toPublic(rec.state, 0));
    advance(state, now, dictionary);
    const result = fn(state, now);
    advance(state, now, dictionary);
    if (JSON.stringify(state) === original) return { state, version: rec.version, result };
    const afterPub = toPublic(state, rec.version + 1);
    const pubChanged = JSON.stringify(toPublic(state, 0)) !== beforePub;
    const v = await store.save(code, rec.version, state, pubChanged ? afterPub : null);
    if (v !== null) return { state, version: v, result };
    await new Promise((r) => setTimeout(r, 5 + Math.random() * 30 * (attempt + 1)));
  }
  throw new GameError("conflict", "The server is busy, please try again.", 503);
}

/* ---------------- Public operations ---------------- */

export async function createRoom(name: unknown, avatar: unknown) {
  const store = getStore();
  const session = newSession();
  const now = Date.now();
  for (let i = 0; i < 10; i++) {
    const code = newRoomCode();
    const host = newPlayer(session.id, session.tokenHash, name, avatar, now);
    const state = createGame(code, host, now);
    if (await store.create(code, state, toPublic(state, 1))) {
      return { code, playerId: session.id, token: session.token, view: buildView(state, 1, session.id) };
    }
  }
  throw new GameError("conflict", "Could not create a room, please try again.", 503);
}

export async function joinRoom(rawCode: string, name: unknown, avatar: unknown, auth: Auth) {
  // Re-joining with a valid session simply resumes the seat (refresh / reconnect).
  const session = newSession();
  let resumed = false;
  const { state, version } = await mutate(rawCode, (s, now) => {
    const existing = s.seats.find((p) => p && p.id === auth.playerId);
    if (existing && tokenMatches(auth.token, existing.tokenHash)) {
      resumed = true;
      heartbeat(s, existing.id, now);
      return;
    }
    joinGame(s, newPlayer(session.id, session.tokenHash, name, avatar, now), now);
  });
  const playerId = resumed ? auth.playerId! : session.id;
  return {
    code: state.code,
    playerId,
    token: resumed ? auth.token! : session.token,
    view: buildView(state, version, playerId),
  };
}

export async function getRoom(rawCode: string, auth: Auth): Promise<RoomView> {
  const { state, version } = await mutate(rawCode, () => undefined);
  const p = state.seats.find((s) => s && s.id === auth.playerId);
  const me = p && tokenMatches(auth.token, p.tokenHash) ? p.id : null;
  return buildView(state, version, me);
}

export type Action =
  | { type: "heartbeat" }
  | { type: "tick" }
  | { type: "ready"; ready: boolean }
  | { type: "config"; targetScore: number }
  | { type: "select"; letter: string; lock: boolean }
  | { type: "submit"; word: string; round: number }
  | { type: "next" }
  | { type: "lobby" }
  | { type: "leave" };

export async function performAction(rawCode: string, auth: Auth, action: Action, receivedAt: number) {
  const { state, version, result } = await mutate(rawCode, (s, now): SubmitResult | null => {
    const p = authenticate(s, auth);
    // Any authenticated action proves the player is here.
    if (action.type !== "leave") heartbeat(s, p.id, now);
    switch (action.type) {
      case "heartbeat":
      case "tick":
        return null;
      case "ready":
        setReady(s, p.id, !!action.ready, now);
        return null;
      case "config":
        setTargetScore(s, p.id, action.targetScore);
        return null;
      case "select":
        selectLetter(s, p.id, action.letter, !!action.lock, now);
        return null;
      case "submit":
        return submitWord(s, p.id, action.word, action.round, receivedAt, now, dictionary);
      case "next":
        voteNext(s, p.id, now);
        return null;
      case "lobby":
        requestLobby(s, p.id, now);
        return null;
      case "leave":
        leave(s, p.id, now);
        return null;
      default:
        throw new GameError("bad_input", "Unknown action.");
    }
  });
  const stillIn = state.seats.some((s) => s && s.id === auth.playerId);
  return { view: buildView(state, version, stillIn ? auth.playerId : null), result };
}

export async function markPlayerAway(rawCode: string, auth: Auth) {
  await mutate(rawCode, (s, now) => {
    authenticate(s, auth);
    markAway(s, auth.playerId!, now);
  });
}
