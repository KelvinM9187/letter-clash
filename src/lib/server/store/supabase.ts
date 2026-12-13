import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { GameState, PublicState } from "@/lib/game/types";
import type { GameStore, StoredGame } from "./types";

/**
 * Supabase (Postgres) store. Uses the SERVICE ROLE key, which must only ever
 * exist on the server. Writes go through the `lc_create_game` / `lc_save_game`
 * SQL functions (see supabase/migrations), which update the private game row
 * and the public, Realtime-enabled projection in one transaction.
 */
let client: SupabaseClient | null = null;

function db(): SupabaseClient {
  if (!client) {
    client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

export const supabaseStore: GameStore = {
  kind: "supabase",
  async create(code: string, state: GameState, pub: PublicState) {
    const { data, error } = await db().rpc("lc_create_game", { p_code: code, p_state: state, p_public: pub });
    if (error) throw new Error(`Supabase create failed: ${error.message}`);
    return data === true;
  },
  async load(code: string): Promise<StoredGame | null> {
    const { data, error } = await db().from("lc_games").select("state, version").eq("code", code).maybeSingle();
    if (error) throw new Error(`Supabase load failed: ${error.message}`);
    return data ? { state: data.state as GameState, version: data.version as number } : null;
  },
  async save(code, expectedVersion, state, pub) {
    const { data, error } = await db().rpc("lc_save_game", {
      p_code: code,
      p_expected: expectedVersion,
      p_state: state,
      p_public: pub ? { ...pub, version: expectedVersion + 1 } : null,
    });
    if (error) throw new Error(`Supabase save failed: ${error.message}`);
    return (data as number | null) ?? null;
  },
};
