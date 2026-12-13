import { NextResponse } from "next/server";
import { GameError } from "@/lib/game/engine";
import type { Auth } from "@/lib/server/rooms";

export function authFrom(req: Request, body?: Record<string, unknown>): Auth {
  const h = req.headers;
  return {
    playerId: h.get("x-lc-player") ?? (typeof body?.playerId === "string" ? body.playerId : null),
    token: h.get("x-lc-token") ?? (typeof body?.token === "string" ? body.token : null),
  };
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const text = await req.text();
    if (text.length > 10_000) return {};
    const v = text ? JSON.parse(text) : {};
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

export function errorResponse(err: unknown) {
  if (err instanceof GameError) {
    return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
  }
  console.error("[letter-clash]", err);
  return NextResponse.json({ error: "Something went wrong. Please try again.", code: "server" }, { status: 500 });
}

export const noStore = { "Cache-Control": "no-store" };
