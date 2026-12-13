import type { GameState, PublicState } from "@/lib/game/types";

export interface StoredGame {
  state: GameState;
  version: number;
}

/**
 * Persistence for game rooms. Implementations must provide optimistic
 * concurrency: `save` only succeeds if the stored version still equals
 * `expectedVersion`, which guarantees that two simultaneous requests can never
 * both apply (e.g. two players both "winning" the same round).
 */
export interface GameStore {
  readonly kind: "memory" | "supabase";
  create(code: string, state: GameState, pub: PublicState): Promise<boolean>;
  load(code: string): Promise<StoredGame | null>;
  /** Returns the new version, or null on conflict. `pub` is null when the public view did not change. */
  save(code: string, expectedVersion: number, state: GameState, pub: PublicState | null): Promise<number | null>;
}
