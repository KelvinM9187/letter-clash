/**
 * LETTER CLASH game engine.
 *
 * Pure, deterministic state transitions. Every function takes the current
 * authoritative `GameState` and the server's clock (`now`) and mutates the
 * state in place. Nothing here talks to the network, a database or a browser,
 * which keeps all game rules in one testable place and lets the same engine
 * run on any trusted backend (Next.js route handlers, an Edge Function, ...).
 *
 * Time is never driven by browser timers: each phase stores an absolute
 * server timestamp (`phaseEndsAt`) and `advance()` moves the game forward
 * whenever the server handles any request at or after that time.
 */
import {
  ALPHABET,
  AUTO_PICK_FIRST,
  AUTO_PICK_LAST,
  DEFAULT_TARGET_SCORE,
  MAX_ATTEMPTS_PER_ROUND,
  MAX_NAME_LENGTH,
  MAX_WORD_LENGTH,
  TARGET_SCORE_OPTIONS,
  TIMING,
} from "./config";
import { DEFAULT_AVATAR, isAvatarId } from "./avatars";
import type {
  GameState,
  MeView,
  PlayerState,
  PublicPlayer,
  PublicState,
  RoundState,
  Seat,
} from "./types";

export interface Dictionary {
  isWord(word: string): boolean;
  /** A few example answers for a first/last letter pair (shown after a round). */
  examples(first: string, last: string, limit: number): string[];
}

export class GameError extends Error {
  constructor(
    public code:
      | "not_found"
      | "room_full"
      | "not_in_room"
      | "bad_phase"
      | "not_host"
      | "bad_input"
      | "conflict",
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export function sanitizeName(raw: unknown): string {
  const s = typeof raw === "string" ? raw : "";
  const cleaned = s
    .replace(/[\u0000-\u001f\u007f<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_NAME_LENGTH);
  return cleaned || "Player";
}

export function sanitizeAvatar(raw: unknown): string {
  return isAvatarId(raw) ? raw : DEFAULT_AVATAR;
}

function seatOf(state: GameState, playerId: string): Seat | null {
  if (state.seats[0]?.id === playerId) return 0;
  if (state.seats[1]?.id === playerId) return 1;
  return null;
}

export function requireSeat(state: GameState, playerId: string): Seat {
  const seat = seatOf(state, playerId);
  if (seat === null) throw new GameError("not_in_room", "You are not in this room.", 403);
  return seat;
}

function bothSeated(state: GameState): state is GameState & { seats: [PlayerState, PlayerState] } {
  return !!state.seats[0] && !!state.seats[1];
}

function setPhase(state: GameState, phase: GameState["phase"], startsAt: number, durationMs: number | null) {
  state.phase = phase;
  state.phaseStartedAt = startsAt;
  state.phaseEndsAt = durationMs === null ? null : startsAt + durationMs;
}

function pick<T>(arr: readonly T[], rand: () => number): T {
  return arr[Math.floor(rand() * arr.length) % arr.length];
}

export function normalizeLetter(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const l = raw.trim().toUpperCase();
  return ALPHABET.includes(l) ? l : null;
}

/* ------------------------------------------------------------------ */
/* Room lifecycle                                                      */
/* ------------------------------------------------------------------ */

export function newPlayer(id: string, tokenHash: string, name: unknown, avatar: unknown, now: number): PlayerState {
  return {
    id,
    tokenHash,
    name: sanitizeName(name),
    avatar: sanitizeAvatar(avatar),
    ready: false,
    connected: true,
    lastSeen: now,
    disconnectedAt: null,
    score: 0,
    joinedAt: now,
    wantsNext: false,
  };
}

export function createGame(code: string, host: PlayerState, now: number): GameState {
  return {
    code,
    createdAt: now,
    hostId: host.id,
    targetScore: DEFAULT_TARGET_SCORE,
    phase: "lobby",
    phaseStartedAt: now,
    phaseEndsAt: null,
    seats: [host, null],
    round: null,
    history: [],
    matchWinner: null,
    matchEndReason: null,
    departedName: null,
  };
}

/** Second player joins. Throws if the room is full. */
export function joinGame(state: GameState, player: PlayerState, now: number): Seat {
  const existing = seatOf(state, player.id);
  if (existing !== null) return existing;
  const free: Seat | null = !state.seats[0] ? 0 : !state.seats[1] ? 1 : null;
  if (free === null) throw new GameError("room_full", "This room is full. Ask your friend for a new code.", 409);
  state.seats[free] = player;
  if (!state.seats[0] || state.seats[0].id === player.id) state.hostId = player.id;
  // A player joining a finished / abandoned match brings everyone back to the lobby.
  if (state.phase !== "lobby") returnToLobby(state, now);
  for (const p of state.seats) if (p) p.ready = false;
  return free;
}

function removeFromSeat(state: GameState, seat: Seat) {
  state.seats[seat] = null;
  // Keep Player 1 in seat 0 and make them host if the host left.
  if (!state.seats[0] && state.seats[1]) {
    state.seats[0] = state.seats[1];
    state.seats[1] = null;
  }
  if (state.seats[0]) state.hostId = state.seats[0].id;
}

export function returnToLobby(state: GameState, now: number) {
  setPhase(state, "lobby", now, null);
  state.round = null;
  state.history = [];
  state.matchWinner = null;
  state.matchEndReason = null;
  state.departedName = null;
  for (const p of state.seats) {
    if (!p) continue;
    p.ready = false;
    p.score = 0;
    p.wantsNext = false;
  }
}

export function leave(state: GameState, playerId: string, now: number) {
  const seat = seatOf(state, playerId);
  if (seat === null) return;
  const leaver = state.seats[seat]!;
  const inMatch = state.phase !== "lobby" && state.phase !== "match_over";
  if (inMatch && bothSeated(state)) {
    endMatch(state, (1 - seat) as Seat, "left", now);
    state.departedName = leaver.name;
  }
  removeFromSeat(state, seat);
  if (state.phase === "match_over" || state.phase === "lobby") {
    for (const p of state.seats) if (p) {
      p.ready = false;
      p.wantsNext = false;
    }
  }
}

export function setReady(state: GameState, playerId: string, ready: boolean, now: number) {
  const seat = requireSeat(state, playerId);
  if (state.phase !== "lobby") throw new GameError("bad_phase", "The game has already started.");
  state.seats[seat]!.ready = !!ready;
  maybeStartMatch(state, now);
}

export function setTargetScore(state: GameState, playerId: string, target: unknown) {
  requireSeat(state, playerId);
  if (state.hostId !== playerId) throw new GameError("not_host", "Only the host can change the winning score.", 403);
  if (state.phase !== "lobby") throw new GameError("bad_phase", "Change the winning score in the lobby.");
  const t = Number(target);
  if (!(TARGET_SCORE_OPTIONS as readonly number[]).includes(t)) throw new GameError("bad_input", "Invalid winning score.");
  state.targetScore = t;
  // Changing the rules un-readies the guest so nobody is surprised.
  for (const p of state.seats) if (p && p.id !== playerId) p.ready = false;
}

function maybeStartMatch(state: GameState, now: number) {
  if (state.phase !== "lobby" || !bothSeated(state)) return;
  const [a, b] = state.seats;
  if (a.ready && b.ready && a.connected && b.connected) startMatch(state, now);
}

function startMatch(state: GameState, now: number) {
  state.history = [];
  state.matchWinner = null;
  state.matchEndReason = null;
  state.departedName = null;
  for (const p of state.seats) if (p) {
    p.score = 0;
    p.wantsNext = false;
  }
  startRound(state, 1, now);
}

function startRound(state: GameState, number: number, at: number) {
  const scores: [number, number] = [state.seats[0]?.score ?? 0, state.seats[1]?.score ?? 0];
  state.round = {
    number,
    letters: [null, null],
    tentative: [null, null],
    locked: [false, false],
    autoPicked: [false, false],
    revealedAt: null,
    battleStartsAt: null,
    battleEndsAt: null,
    attempts: [],
    winner: null,
    decidedAt: null,
    scoresBefore: scores,
    examples: [],
  };
  for (const p of state.seats) if (p) p.wantsNext = false;
  setPhase(state, "countdown", at, TIMING.countdownMs);
}

/* ------------------------------------------------------------------ */
/* Letter selection                                                    */
/* ------------------------------------------------------------------ */

export function selectLetter(state: GameState, playerId: string, rawLetter: unknown, lock: boolean, now: number) {
  const seat = requireSeat(state, playerId);
  const round = state.round;
  if (state.phase !== "selecting" || !round) throw new GameError("bad_phase", "Letter selection is closed.");
  if (round.locked[seat]) throw new GameError("bad_phase", "Your letter is already locked in.");
  const letter = normalizeLetter(rawLetter);
  if (!letter) throw new GameError("bad_input", "Pick a letter from A to Z.");
  round.tentative[seat] = letter;
  if (lock) {
    round.letters[seat] = letter;
    round.locked[seat] = true;
  }
  if (round.locked[0] && round.locked[1]) reveal(state, now);
}

function reveal(state: GameState, at: number, deps?: { rand?: () => number }) {
  const round = state.round!;
  const rand = deps?.rand ?? Math.random;
  for (const seat of [0, 1] as Seat[]) {
    if (!round.locked[seat]) {
      const tentative = round.tentative[seat];
      round.letters[seat] = tentative ?? pick(seat === 0 ? AUTO_PICK_FIRST : AUTO_PICK_LAST, rand);
      round.autoPicked[seat] = !tentative;
      round.locked[seat] = true;
    }
  }
  round.revealedAt = at;
  round.battleStartsAt = at + TIMING.revealMs;
  round.battleEndsAt = round.battleStartsAt + TIMING.battleMs;
  setPhase(state, "reveal", at, TIMING.revealMs);
}

/* ------------------------------------------------------------------ */
/* Word battle                                                         */
/* ------------------------------------------------------------------ */

export type SubmitResult =
  | { ok: true; word: string; won: true }
  | { ok: false; word: string; reason: string; code: SubmitRejection };

export type SubmitRejection =
  | "not_open"
  | "too_late"
  | "round_over"
  | "empty"
  | "letters_only"
  | "too_short"
  | "too_long"
  | "wrong_start"
  | "wrong_end"
  | "duplicate"
  | "not_a_word"
  | "too_many";

export function normalizeWord(raw: unknown): string {
  return (typeof raw === "string" ? raw : "").trim().toLowerCase();
}

/**
 * Validate and apply a submitted word. `receivedAt` is the server time at
 * which the request arrived (captured before any database round-trips), and
 * is the authoritative timestamp for "who was first".
 */
export function submitWord(
  state: GameState,
  playerId: string,
  rawWord: unknown,
  roundNumber: unknown,
  receivedAt: number,
  now: number,
  dict: Dictionary,
): SubmitResult {
  const seat = requireSeat(state, playerId);
  const round = state.round;
  const word = normalizeWord(rawWord);
  const reject = (code: SubmitRejection, reason: string, record = true): SubmitResult => {
    if (record && round && word) round.attempts.push({ playerId, word, receivedAt, ok: false, reason });
    return { ok: false, word, reason, code };
  };

  if (!round || (typeof roundNumber === "number" && roundNumber !== round.number)) {
    return reject("round_over", "That round is already over.", false);
  }

  // Tie-break: the other player's win was committed first, but this request
  // reached the server earlier. Earliest server receipt wins.
  // Also covers a word that arrived just before the buzzer but was processed
  // after the server had already closed the round as a draw.
  if (state.phase === "result" || state.phase === "match_over") {
    if (canOverturn(state, round, seat, receivedAt, now) && validate(word, round, dict) === null) {
      round.attempts.push({ playerId, word, receivedAt, ok: true });
      awardRound(state, seat, playerId, word, receivedAt, now, dict);
      return { ok: true, word, won: true };
    }
    return reject("round_over", "Too slow — the round is already over!", false);
  }

  if (state.phase === "countdown" || state.phase === "selecting" || state.phase === "reveal") {
    return reject("not_open", "Hold on — the race hasn't started yet.", false);
  }
  if (state.phase !== "battle") return reject("round_over", "That round is already over.", false);
  if (round.battleEndsAt !== null && receivedAt > round.battleEndsAt) {
    return reject("too_late", "Time's up!", false);
  }
  if (round.battleStartsAt !== null && receivedAt < round.battleStartsAt) {
    return reject("not_open", "Hold on — the race hasn't started yet.", false);
  }
  const mine = round.attempts.filter((a) => a.playerId === playerId).length;
  if (mine >= MAX_ATTEMPTS_PER_ROUND) return reject("too_many", "That's enough guesses for this round!", false);
  if (!word) return reject("empty", "Type a word first.", false);
  if (round.attempts.some((a) => a.word === word)) {
    return reject("duplicate", `“${word.toUpperCase()}” was already tried this round.`, false);
  }
  const problem = validate(word, round, dict);
  if (problem) return reject(problem.code, problem.reason);

  round.attempts.push({ playerId, word, receivedAt, ok: true });
  awardRound(state, seat, playerId, word, receivedAt, now, dict);
  return { ok: true, word, won: true };
}

function validate(word: string, round: RoundState, dict: Dictionary): { code: SubmitRejection; reason: string } | null {
  const [first, last] = round.letters as [string, string];
  if (!word) return { code: "empty", reason: "Type a word first." };
  if (!/^[a-z]+$/.test(word)) return { code: "letters_only", reason: "Letters only — no spaces, numbers or symbols." };
  if (word.length > MAX_WORD_LENGTH) return { code: "too_long", reason: "That's a bit too long to be a word!" };
  if (word.length < 2) return { code: "too_short", reason: "Words need at least 2 letters." };
  if (word[0] !== first.toLowerCase()) return { code: "wrong_start", reason: `Your word must start with ${first}.` };
  if (word[word.length - 1] !== last.toLowerCase()) return { code: "wrong_end", reason: `Your word must end with ${last}.` };
  if (!dict.isWord(word)) return { code: "not_a_word", reason: `“${word.toUpperCase()}” isn't in our dictionary.` };
  return null;
}

function canOverturn(state: GameState, round: RoundState, seat: Seat, receivedAt: number, now: number): boolean {
  const w = round.winner;
  return (
    (w === null || (w.seat !== seat && receivedAt < w.receivedAt)) &&
    round.battleStartsAt !== null &&
    round.battleEndsAt !== null &&
    receivedAt >= round.battleStartsAt &&
    receivedAt <= round.battleEndsAt &&
    round.decidedAt !== null &&
    now - round.decidedAt <= TIMING.tieWindowMs &&
    (state.matchEndReason === null || state.matchEndReason === "score")
  );
}

function awardRound(state: GameState, seat: Seat, playerId: string, word: string, receivedAt: number, now: number, dict: Dictionary) {
  const round = state.round!;
  // Scores are always recomputed from the snapshot taken at round start, so
  // overturning a result can never double count.
  state.seats.forEach((p, i) => {
    if (p) p.score = round.scoresBefore[i];
  });
  state.seats[seat]!.score += 1;
  round.winner = { seat, playerId, word, receivedAt };
  round.decidedAt = now;
  round.examples = dict.examples(round.letters[0]!, round.letters[1]!, 5).filter((w) => w !== word).slice(0, 4);
  recordHistory(state);
  if (state.seats[seat]!.score >= state.targetScore) {
    endMatch(state, seat, "score", now);
  } else {
    state.matchWinner = null;
    state.matchEndReason = null;
    setPhase(state, "result", now, TIMING.resultMs);
  }
  for (const p of state.seats) if (p) p.wantsNext = false;
}

function recordHistory(state: GameState) {
  const round = state.round!;
  const entry = {
    number: round.number,
    first: round.letters[0]!,
    last: round.letters[1]!,
    winnerSeat: round.winner?.seat ?? null,
    word: round.winner?.word ?? null,
  };
  const idx = state.history.findIndex((h) => h.number === round.number);
  if (idx >= 0) state.history[idx] = entry;
  else state.history.push(entry);
}

function endMatch(state: GameState, winner: Seat, reason: GameState["matchEndReason"], now: number) {
  state.matchWinner = winner;
  state.matchEndReason = reason;
  setPhase(state, "match_over", now, null);
  for (const p of state.seats) if (p) p.wantsNext = false;
}

/** Round-result "Next round" vote and match-over "Play again" vote. */
export function voteNext(state: GameState, playerId: string, now: number) {
  const seat = requireSeat(state, playerId);
  if (state.phase !== "result" && state.phase !== "match_over") throw new GameError("bad_phase", "Nothing to continue yet.");
  if (state.phase === "match_over" && !bothSeated(state)) {
    throw new GameError("bad_phase", "Your opponent has left. Return to the lobby to invite someone new.");
  }
  state.seats[seat]!.wantsNext = true;
  if (bothSeated(state) && state.seats[0].wantsNext && state.seats[1].wantsNext) {
    if (state.phase === "result") startRound(state, (state.round?.number ?? 0) + 1, now);
    else startMatch(state, now);
  }
}

export function requestLobby(state: GameState, playerId: string, now: number) {
  requireSeat(state, playerId);
  if (state.phase === "lobby") return;
  if (state.phase !== "result" && state.phase !== "match_over") {
    throw new GameError("bad_phase", "Finish the round first.");
  }
  returnToLobby(state, now);
}

/* ------------------------------------------------------------------ */
/* Presence                                                            */
/* ------------------------------------------------------------------ */

export function heartbeat(state: GameState, playerId: string, now: number) {
  const seat = requireSeat(state, playerId);
  const p = state.seats[seat]!;
  p.lastSeen = now;
  if (!p.connected) {
    p.connected = true;
    p.disconnectedAt = null;
  }
}

/** Browser tab closed / hidden (sendBeacon). Heartbeats revive the player. */
export function markAway(state: GameState, playerId: string, now: number) {
  const seat = seatOf(state, playerId);
  if (seat === null) return;
  const p = state.seats[seat]!;
  if (p.connected) {
    p.connected = false;
    p.disconnectedAt = now;
  }
  if (state.phase === "lobby") p.ready = false;
}

/* ------------------------------------------------------------------ */
/* Clock                                                               */
/* ------------------------------------------------------------------ */

/**
 * Move the game forward according to the server clock. Call this on every
 * request before applying the action. Returns true if anything changed.
 */
export function advance(state: GameState, now: number, dict: Dictionary, rand: () => number = Math.random): boolean {
  let changed = false;

  // Presence.
  for (const seat of [0, 1] as Seat[]) {
    const p = state.seats[seat];
    if (!p) continue;
    if (p.connected && now - p.lastSeen > TIMING.disconnectMs) {
      p.connected = false;
      p.disconnectedAt = p.lastSeen;
      if (state.phase === "lobby") p.ready = false;
      changed = true;
    }
  }

  for (let guard = 0; guard < 20; guard++) {
    const step = advanceOnce(state, now, dict, rand);
    if (!step) break;
    changed = true;
  }
  return changed;
}

function advanceOnce(state: GameState, now: number, dict: Dictionary, rand: () => number): boolean {
  // Long disconnections.
  for (const seat of [0, 1] as Seat[]) {
    const p = state.seats[seat];
    if (!p || p.connected || p.disconnectedAt === null) continue;
    const gone = now - p.disconnectedAt;
    if (state.phase === "lobby" && gone > TIMING.lobbyDropMs) {
      removeFromSeat(state, seat);
      for (const q of state.seats) if (q) q.ready = false;
      return true;
    }
    const inMatch = state.phase !== "lobby" && state.phase !== "match_over";
    if (inMatch && gone > TIMING.forfeitMs && bothSeated(state)) {
      const other = state.seats[(1 - seat) as Seat]!;
      if (other.connected) {
        state.departedName = p.name;
        endMatch(state, (1 - seat) as Seat, "forfeit", now);
        return true;
      }
    }
  }

  if (state.phase === "lobby") {
    const before = state.phase;
    maybeStartMatch(state, now);
    return state.phase !== before;
  }

  if (state.phaseEndsAt === null || now < state.phaseEndsAt) return false;
  // If nobody was around to advance the clock for a while, start the next
  // phase from "now" instead of replaying a long-gone schedule.
  const at = now - state.phaseEndsAt > 1000 ? now : state.phaseEndsAt;
  const round = state.round!;

  switch (state.phase) {
    case "countdown":
      setPhase(state, "selecting", at, TIMING.selectMs);
      return true;
    case "selecting":
      reveal(state, at, { rand });
      return true;
    case "reveal":
      setPhase(state, "battle", round.battleStartsAt ?? at, TIMING.battleMs);
      state.phaseEndsAt = round.battleEndsAt ?? state.phaseEndsAt;
      return true;
    case "battle":
      // Nobody found a word: draw, no points.
      round.decidedAt = now;
      round.examples = dict.examples(round.letters[0]!, round.letters[1]!, 4);
      recordHistory(state);
      setPhase(state, "result", at, TIMING.resultMs);
      return true;
    case "result":
      startRound(state, round.number + 1, at);
      return true;
    default:
      return false;
  }
}

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

const REVEALED_PHASES = new Set(["reveal", "battle", "result", "match_over"]);

export function lettersRevealed(state: GameState): boolean {
  return !!state.round && REVEALED_PHASES.has(state.phase) && state.round.revealedAt !== null;
}

/** The sanitised state every browser may see. NEVER contains secret letters before reveal. */
export function toPublic(state: GameState, version: number): PublicState {
  const round = state.round;
  const revealed = lettersRevealed(state);
  const pubPlayer = (p: PlayerState | null, seat: Seat): PublicPlayer | null =>
    p && {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seat,
      isHost: p.id === state.hostId,
      ready: p.ready,
      connected: p.connected,
      score: p.score,
      wantsNext: p.wantsNext,
      locked: !!round && round.locked[seat] && (state.phase === "selecting" || revealed),
      attempts: round ? round.attempts.filter((a) => a.playerId === p.id).length : 0,
    };
  return {
    code: state.code,
    version,
    phase: state.phase,
    phaseStartedAt: state.phaseStartedAt,
    phaseEndsAt: state.phaseEndsAt,
    targetScore: state.targetScore,
    hostId: state.hostId,
    seats: [pubPlayer(state.seats[0], 0), pubPlayer(state.seats[1], 1)],
    round: round && {
      number: round.number,
      first: revealed ? round.letters[0] : null,
      last: revealed ? round.letters[1] : null,
      autoPicked: revealed ? round.autoPicked : [false, false],
      battleStartsAt: revealed ? round.battleStartsAt : null,
      battleEndsAt: revealed ? round.battleEndsAt : null,
      winner: round.winner && { seat: round.winner.seat, word: round.winner.word },
      examples: state.phase === "result" || state.phase === "match_over" ? round.examples : [],
    },
    history: state.history,
    matchWinner: state.matchWinner,
    matchEndReason: state.matchEndReason,
    departedName: state.departedName,
  };
}

/** Private data for one player only. */
export function toMe(state: GameState, playerId: string): MeView | null {
  const seat = seatOf(state, playerId);
  if (seat === null) return null;
  const round = state.round;
  return {
    id: playerId,
    seat,
    letter: round ? (round.letters[seat] ?? round.tentative[seat]) : null,
    locked: !!round && round.locked[seat],
    attempts: round
      ? round.attempts.filter((a) => a.playerId === playerId).map((a) => ({ word: a.word, ok: a.ok, reason: a.reason }))
      : [],
  };
}
