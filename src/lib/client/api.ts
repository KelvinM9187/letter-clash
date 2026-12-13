"use client";
import type { RoomView } from "@/lib/game/types";
import type { RoomSession } from "./profile";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export interface SubmitResultDto {
  ok: boolean;
  word: string;
  reason?: string;
  code?: string;
}

export interface JoinResponse {
  code: string;
  playerId: string;
  token: string;
  view: RoomView;
}

async function request<T>(path: string, init: RequestInit & { session?: RoomSession | null } = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (init.session) {
    headers["x-lc-player"] = init.session.playerId;
    headers["x-lc-token"] = init.session.token;
  }
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers, cache: "no-store" });
  } catch {
    throw new ApiError(0, "network", "Connection problem. Check your internet and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.code ?? "error", data.error ?? "Something went wrong.");
  return data as T;
}

export const api = {
  createRoom: (name: string, avatar: string) =>
    request<JoinResponse>("/api/rooms", { method: "POST", body: JSON.stringify({ name, avatar }) }),
  joinRoom: (code: string, name: string, avatar: string, session: RoomSession | null) =>
    request<JoinResponse>(`/api/rooms/${encodeURIComponent(code)}/join`, {
      method: "POST",
      body: JSON.stringify({ name, avatar }),
      session,
    }),
  getRoom: (code: string, session: RoomSession | null) =>
    request<RoomView>(`/api/rooms/${encodeURIComponent(code)}`, { session }),
  action: (code: string, session: RoomSession, action: Record<string, unknown>) =>
    request<{ view: RoomView; result: SubmitResultDto | null }>(`/api/rooms/${encodeURIComponent(code)}/action`, {
      method: "POST",
      body: JSON.stringify(action),
      session,
    }),
  away: (code: string, session: RoomSession) => {
    const body = JSON.stringify({ playerId: session.playerId, token: session.token });
    const url = `/api/rooms/${encodeURIComponent(code)}/away`;
    if (navigator.sendBeacon) navigator.sendBeacon(url, new Blob([body], { type: "application/json" }));
    else fetch(url, { method: "POST", body, keepalive: true }).catch(() => {});
  },
};
