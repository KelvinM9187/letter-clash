/** All game timings live here so they are easy to tune. Milliseconds. */
export const TIMING = {
  /** "Round N — 3, 2, 1" before letter selection. */
  countdownMs: 3000,
  /** Secret letter selection window. */
  selectMs: 10000,
  /** Both letters are shown, submissions not yet open (equalises network lag). */
  revealMs: 2000,
  /** Word race. */
  battleMs: 15000,
  /** Round results before the next round starts automatically. */
  resultMs: 6000,
  /** Client heartbeat interval. */
  heartbeatMs: 4000,
  /** No heartbeat for this long => shown as disconnected. */
  disconnectMs: 12000,
  /**
   * A disconnected player is removed from the lobby after this long. Generous
   * because phones pause the page while the host is in WhatsApp sending the invite.
   */
  lobbyDropMs: 10 * 60 * 1000,
  /** A disconnected player forfeits the match after this long (covers a quick app switch or call). */
  forfeitMs: 60000,
  /** Window in which an earlier-received valid submission can still overturn a result (race tie-break). */
  tieWindowMs: 2000,
} as const;

export const TARGET_SCORE_OPTIONS = [3, 5, 7, 10] as const;
export const DEFAULT_TARGET_SCORE = 5;
export const MAX_ATTEMPTS_PER_ROUND = 40;
export const MAX_WORD_LENGTH = 32;
export const MAX_NAME_LENGTH = 16;

export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

/** Letters used when a player does not pick in time (kept friendly). */
export const AUTO_PICK_FIRST = "ABCDEFGHLMPRSTW".split("");
export const AUTO_PICK_LAST = "ADEHKLMNPRSTY".split("");
