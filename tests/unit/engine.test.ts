import { describe, expect, it } from "vitest";
import {
  advance,
  createGame,
  GameError,
  heartbeat,
  joinGame,
  leave,
  newPlayer,
  selectLetter,
  setReady,
  submitWord,
  toMe,
  toPublic,
  voteNext,
  type Dictionary,
} from "@/lib/game/engine";
import { TIMING } from "@/lib/game/config";
import type { GameState } from "@/lib/game/types";

const WORDS = new Set(["bat", "boat", "bright", "best", "beat", "area", "aura", "tot", "toast"]);
const dict: Dictionary = {
  isWord: (w) => WORDS.has(w),
  examples: (f, l) => [...WORDS].filter((w) => w[0] === f.toLowerCase() && w.endsWith(l.toLowerCase())),
};

let now = 1_000_000;
function setup(): GameState {
  now = 1_000_000;
  const s = createGame("LC-TEST1", newPlayer("p1", "h1", "Alice", "fox", now), now);
  joinGame(s, newPlayer("p2", "h2", "Bob", "panda", now), now);
  return s;
}
function tick(s: GameState, ms: number) {
  now += ms;
  heartbeat(s, "p1", now);
  heartbeat(s, "p2", now);
  advance(s, now, dict);
}
function toBattle(s: GameState, first = "B", last = "T") {
  setReady(s, "p1", true, now);
  setReady(s, "p2", true, now);
  expect(s.phase).toBe("countdown");
  tick(s, TIMING.countdownMs);
  expect(s.phase).toBe("selecting");
  selectLetter(s, "p1", first, true, now);
  selectLetter(s, "p2", last, true, now);
  expect(s.phase).toBe("reveal");
  tick(s, TIMING.revealMs);
  expect(s.phase).toBe("battle");
}

describe("lobby", () => {
  it("rejects a third player", () => {
    const s = setup();
    expect(() => joinGame(s, newPlayer("p3", "h3", "Eve", "fox", now), now)).toThrow(GameError);
  });
  it("starts only when both are ready", () => {
    const s = setup();
    setReady(s, "p1", true, now);
    expect(s.phase).toBe("lobby");
    setReady(s, "p2", true, now);
    expect(s.phase).toBe("countdown");
  });
  it("promotes the guest to host when the host leaves", () => {
    const s = setup();
    leave(s, "p1", now);
    expect(s.seats[0]?.id).toBe("p2");
    expect(s.hostId).toBe("p2");
    expect(s.seats[1]).toBeNull();
  });
  it("removes a long-disconnected guest from the lobby", () => {
    const s = setup();
    now += TIMING.lobbyDropMs + TIMING.disconnectMs + 10;
    heartbeat(s, "p1", now);
    advance(s, now, dict);
    advance(s, now + TIMING.lobbyDropMs + 10, dict);
    expect(s.seats[1]).toBeNull();
  });
});

describe("secret letters", () => {
  it("never exposes letters before the reveal", () => {
    const s = setup();
    setReady(s, "p1", true, now);
    setReady(s, "p2", true, now);
    tick(s, TIMING.countdownMs);
    selectLetter(s, "p1", "B", true, now);
    const pub = JSON.stringify(toPublic(s, 1));
    expect(pub).not.toContain('"B"');
    expect(toPublic(s, 1).round?.first).toBeNull();
    expect(toMe(s, "p2")?.letter).toBeNull();
    expect(toMe(s, "p1")?.letter).toBe("B");
    expect(toPublic(s, 1).seats[0]?.locked).toBe(true);
  });
  it("cannot change a locked letter", () => {
    const s = setup();
    setReady(s, "p1", true, now);
    setReady(s, "p2", true, now);
    tick(s, TIMING.countdownMs);
    selectLetter(s, "p1", "B", true, now);
    expect(() => selectLetter(s, "p1", "C", true, now)).toThrow(/locked/);
  });
  it("reveals both at once and auto-picks when time runs out", () => {
    const s = setup();
    setReady(s, "p1", true, now);
    setReady(s, "p2", true, now);
    tick(s, TIMING.countdownMs);
    selectLetter(s, "p1", "B", false, now); // tentative only
    tick(s, TIMING.selectMs);
    expect(s.phase).toBe("reveal");
    const pub = toPublic(s, 1);
    expect(pub.round?.first).toBe("B");
    expect(pub.round?.last).toMatch(/^[A-Z]$/);
    expect(pub.round?.autoPicked).toEqual([false, true]);
  });
  it("allows both players to pick the same letter", () => {
    const s = setup();
    toBattle(s, "A", "A");
    const r = submitWord(s, "p2", "area", 1, now, now, dict);
    expect(r.ok).toBe(true);
  });
});

describe("word battle", () => {
  it("rejects submissions before the race opens", () => {
    const s = setup();
    setReady(s, "p1", true, now);
    setReady(s, "p2", true, now);
    tick(s, TIMING.countdownMs);
    selectLetter(s, "p1", "B", true, now);
    selectLetter(s, "p2", "T", true, now);
    const r = submitWord(s, "p1", "bat", 1, now, now, dict);
    expect(r.ok).toBe(false);
  });
  it("validates start, end, length, dictionary and duplicates", () => {
    const s = setup();
    toBattle(s);
    const reasons = ["cat", "bad", "b", "bxt", "b4t"].map((w) => {
      const r = submitWord(s, "p1", w, 1, now, now, dict);
      return r.ok ? "ok" : r.code;
    });
    expect(reasons).toEqual(["wrong_start", "wrong_end", "too_short", "not_a_word", "letters_only"]);
    const dup = submitWord(s, "p2", "bxt", 1, now, now, dict);
    expect(dup.ok ? "ok" : dup.code).toBe("duplicate");
    expect(s.phase).toBe("battle");
  });
  it("awards the first valid word and blocks later ones", () => {
    const s = setup();
    toBattle(s);
    expect(submitWord(s, "p2", "BOAT", 1, now, now, dict).ok).toBe(true);
    expect(s.phase).toBe("result");
    expect(s.seats[1]?.score).toBe(1);
    now += 3000;
    const late = submitWord(s, "p1", "bat", 1, now, now, dict);
    expect(late.ok).toBe(false);
    expect(s.seats[0]?.score).toBe(0);
  });
  it("tie-break: an earlier-received valid word overturns a later commit", () => {
    const s = setup();
    toBattle(s);
    const t = now + 1000;
    expect(submitWord(s, "p2", "boat", 1, t + 5, t + 30, dict).ok).toBe(true);
    // p1's request arrived 5ms earlier but was processed after.
    expect(submitWord(s, "p1", "bat", 1, t, t + 40, dict).ok).toBe(true);
    expect(s.round?.winner?.seat).toBe(0);
    expect(s.seats[0]?.score).toBe(1);
    expect(s.seats[1]?.score).toBe(0);
  });
  it("rejects words after the timer and declares a draw", () => {
    const s = setup();
    toBattle(s);
    tick(s, TIMING.battleMs + 10);
    expect(s.phase).toBe("result");
    expect(s.round?.winner).toBeNull();
    expect(s.seats.map((p) => p?.score)).toEqual([0, 0]);
    expect(submitWord(s, "p1", "bat", 1, now, now, dict).ok).toBe(false);
  });
  it("accepts a word received before the buzzer even if processed after", () => {
    const s = setup();
    toBattle(s);
    const end = s.round!.battleEndsAt!;
    tick(s, TIMING.battleMs + 50); // server already closed the round as a draw
    expect(submitWord(s, "p1", "bat", 1, end - 1, now, dict).ok).toBe(true);
    expect(s.seats[0]?.score).toBe(1);
  });
  it("plays to the target score and supports a rematch", () => {
    const s = setup();
    s.targetScore = 3;
    toBattle(s);
    const words = ["bat", "boat", "best"];
    for (let i = 0; i < 3; i++) {
      expect(submitWord(s, "p1", words[i], i + 1, now, now, dict).ok).toBe(true);
      if (i < 2) {
        tick(s, TIMING.resultMs);
        tick(s, TIMING.countdownMs);
        selectLetter(s, "p1", "B", true, now);
        selectLetter(s, "p2", "T", true, now);
        tick(s, TIMING.revealMs);
      }
    }
    expect(s.phase).toBe("match_over");
    expect(s.matchWinner).toBe(0);
    voteNext(s, "p1", now);
    voteNext(s, "p2", now);
    expect(s.phase).toBe("countdown");
    expect(s.seats.map((p) => p?.score)).toEqual([0, 0]);
  });
});

describe("disconnects", () => {
  it("forfeits a player who stays disconnected mid-match", () => {
    const s = setup();
    toBattle(s);
    for (let i = 0; i < 20; i++) {
      now += 4000;
      heartbeat(s, "p1", now);
      advance(s, now, dict);
    }
    expect(s.phase).toBe("match_over");
    expect(s.matchWinner).toBe(0);
    expect(s.matchEndReason).toBe("forfeit");
  });
  it("leaving mid-match hands the win to the opponent", () => {
    const s = setup();
    toBattle(s);
    leave(s, "p2", now);
    expect(s.phase).toBe("match_over");
    expect(s.matchWinner).toBe(0);
    expect(s.departedName).toBe("Bob");
  });
});
