/**
 * Game state types.
 *
 * `GameState` is the authoritative, server-only state. It contains secrets
 * (letters before reveal, session token hashes, attempted words) and must
 * never be sent to a browser. Browsers receive `PublicState` (identical for
 * everyone) plus a `MeView` that only contains the viewer's own private data.
 */

export type Phase =
  | "lobby"
  | "countdown"
  | "selecting"
  | "reveal"
  | "battle"
  | "result"
  | "match_over";

export type Seat = 0 | 1;

export interface PlayerState {
  id: string;
  tokenHash: string;
  name: string;
  avatar: string;
  ready: boolean;
  connected: boolean;
  lastSeen: number;
  disconnectedAt: number | null;
  score: number;
  joinedAt: number;
  /** Voted to skip the round-result pause / play again after a match. */
  wantsNext: boolean;
}

export interface Attempt {
  playerId: string;
  word: string;
  receivedAt: number;
  ok: boolean;
  reason?: string;
}

export interface RoundWinner {
  seat: Seat;
  playerId: string;
  word: string;
  receivedAt: number;
}

export interface RoundState {
  number: number;
  /** Locked letters. SECRET until phase >= reveal. index 0 = first letter (seat 0), 1 = last letter (seat 1). */
  letters: [string | null, string | null];
  /** Tapped but not locked letters. SECRET, used if time runs out. */
  tentative: [string | null, string | null];
  locked: [boolean, boolean];
  autoPicked: [boolean, boolean];
  revealedAt: number | null;
  battleStartsAt: number | null;
  battleEndsAt: number | null;
  attempts: Attempt[];
  winner: RoundWinner | null;
  decidedAt: number | null;
  scoresBefore: [number, number];
  examples: string[];
}

export interface RoundHistoryEntry {
  number: number;
  first: string;
  last: string;
  winnerSeat: Seat | null;
  word: string | null;
}

export type MatchEndReason = "score" | "forfeit" | "left";

export interface GameState {
  code: string;
  createdAt: number;
  hostId: string;
  targetScore: number;
  phase: Phase;
  phaseStartedAt: number;
  phaseEndsAt: number | null;
  /** seats[0] = Player 1 (chooses the FIRST letter), seats[1] = Player 2 (chooses the LAST letter). */
  seats: [PlayerState | null, PlayerState | null];
  round: RoundState | null;
  history: RoundHistoryEntry[];
  matchWinner: Seat | null;
  matchEndReason: MatchEndReason | null;
  /** Name of the player who left / forfeited, for the result message. */
  departedName: string | null;
}

/* ---------- Views sent to browsers ---------- */

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: string;
  seat: Seat;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
  score: number;
  wantsNext: boolean;
  /** Has this player locked in a letter this round (the letter itself stays secret). */
  locked: boolean;
  /** Number of words tried this round (the words themselves stay secret). */
  attempts: number;
}

export interface PublicRound {
  number: number;
  /** null until revealed. */
  first: string | null;
  last: string | null;
  autoPicked: [boolean, boolean];
  battleStartsAt: number | null;
  battleEndsAt: number | null;
  winner: { seat: Seat; word: string } | null;
  examples: string[];
}

export interface PublicState {
  code: string;
  version: number;
  phase: Phase;
  phaseStartedAt: number;
  phaseEndsAt: number | null;
  targetScore: number;
  hostId: string;
  seats: [PublicPlayer | null, PublicPlayer | null];
  round: PublicRound | null;
  history: RoundHistoryEntry[];
  matchWinner: Seat | null;
  matchEndReason: MatchEndReason | null;
  departedName: string | null;
}

export interface MeView {
  id: string;
  seat: Seat;
  /** My own letter for the current round (tentative or locked). */
  letter: string | null;
  locked: boolean;
  attempts: { word: string; ok: boolean; reason?: string }[];
}

export interface RoomView {
  room: PublicState;
  me: MeView | null;
  serverNow: number;
  realtime: "supabase" | "sse";
}
