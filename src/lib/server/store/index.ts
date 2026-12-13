import "server-only";
import { GameError } from "@/lib/game/engine";
import { memoryStore } from "./memory";
import { supabaseStore } from "./supabase";
import type { GameStore } from "./types";

export function supabaseConfigured(): boolean {
  return !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

let warned = false;

export function getStore(): GameStore {
  if (supabaseConfigured()) return supabaseStore;
  if (process.env.VERCEL) {
    // Serverless instances don't share memory: rooms would randomly vanish.
    throw new GameError(
      "conflict",
      "Server not configured: add the Supabase environment variables in your Vercel project settings.",
      500,
    );
  }
  if (!warned) {
    warned = true;
    console.warn(
      "[letter-clash] Supabase is not configured — using the in-memory development store. " +
        "Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY for production.",
    );
  }
  return memoryStore;
}
