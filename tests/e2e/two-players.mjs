// End-to-end test: two independent browser sessions play a full match.
//
//   BASE_URL=http://localhost:3000 node tests/e2e/two-players.mjs
//
// Uses the system Playwright (require('playwright')). Screenshots are written
// to SHOTS_DIR (default ./screenshots-tmp).
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR ?? "screenshots-tmp";
const SCALE = Number(process.env.SHOT_SCALE ?? 1);
fs.mkdirSync(SHOTS, { recursive: true });

let step = 0;
const log = (msg) => console.log(`✔ ${++step}. ${msg}`);
function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

// In sandboxes with a pre-installed Chromium, point CHROMIUM_PATH at it.
const executablePath = process.env.CHROMIUM_PATH || (fs.existsSync("/opt/pw-browsers/chromium") && !fs.statSync("/opt/pw-browsers/chromium").isDirectory() ? "/opt/pw-browsers/chromium" : undefined);
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const phone = { ...devices["iPhone 13"], deviceScaleFactor: SCALE };
delete phone.defaultBrowserType;
const ctxA = await browser.newContext(phone);
const ctxB = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: SCALE });
const ctxC = await browser.newContext({ viewport: { width: 420, height: 860 } });
const A = await ctxA.newPage();
const B = await ctxB.newPage();
const C = await ctxC.newPage();
for (const [name, p] of [["A", A], ["B", B]]) {
  p.on("pageerror", (e) => console.error(`[${name} pageerror]`, e.message));
  p.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && console.error(`[${name} console]`, m.text()));
}
const shot = (p, name) => p.screenshot({ path: path.join(SHOTS, `${name}.png`) });

async function roomState(page, code) {
  return page.evaluate(async (c) => {
    const s = JSON.parse(localStorage.getItem(`lc:session:${c}`) || "null");
    const r = await fetch(`/api/rooms/${c}`, { headers: s ? { "x-lc-player": s.playerId, "x-lc-token": s.token } : {} });
    return r.json();
  }, code);
}

async function waitPhase(page, code, phase, timeout = 25000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const v = await roomState(page, code);
    if (v.room?.phase === phase) return v;
    await page.waitForTimeout(150);
  }
  throw new Error(`Timed out waiting for phase ${phase}`);
}

async function setName(page, name) {
  await page.getByTestId("nickname").fill(name);
}

async function playToBattle(first, last) {
  await A.getByTestId("letter-grid").waitFor({ timeout: 15000 });
  await B.getByTestId("letter-grid").waitFor({ timeout: 15000 });
  await A.locator(`[data-letter="${first}"]`).click();
  await A.getByTestId("lock-button").click();
  await A.getByTestId("locked-panel").waitFor();
  await B.locator(`[data-letter="${last}"]`).click();
  await B.getByTestId("lock-button").click();
  await A.getByTestId("word-input").waitFor();
  await B.getByTestId("word-input").waitFor();
  await A.locator('[data-testid="word-input"]:enabled').waitFor({ timeout: 6000 });
  await B.locator('[data-testid="word-input"]:enabled').waitFor({ timeout: 6000 });
}

async function submit(page, word) {
  await page.getByTestId("word-input").fill(word);
  await page.getByTestId("submit-word").click();
}

try {
  // 1. Home + create
  await A.goto(BASE);
  await A.getByTestId("create-game").waitFor();
  await setName(A, "Alice");
  await A.waitForTimeout(1200);
  await shot(A, "01-home-mobile");
  await A.getByTestId("create-game").click();
  await A.waitForURL(/\/room\/LC-/);
  await A.getByTestId("room-code").waitFor();
  const code = (await A.getByTestId("room-code").textContent()).trim();
  assert(/^LC-[A-Z0-9]{5}$/.test(code), `room code format ${code}`);
  await A.getByTestId("empty-slot").waitFor();
  await shot(A, "02-lobby-waiting-mobile");
  log(`Alice created room ${code} and is waiting`);

  // 2. Bob joins via invite link
  await B.goto(`${BASE}/room/${code}`);
  await B.getByTestId("join-title").waitFor();
  assert((await B.getByTestId("join-title").textContent()).includes("Alice"), "invite shows host name");
  await setName(B, "Bob");
  await B.getByTestId("join-room").click();
  await B.getByTestId("ready-button").waitFor();
  // Alice's lobby updates in realtime, without a refresh.
  await A.getByTestId("player-name-1").filter({ hasText: "Bob" }).waitFor({ timeout: 5000 });
  log("Bob joined through the invite link; Alice's lobby updated live");

  // 3. Third player is rejected
  await C.goto(`${BASE}/room/${code}`);
  await C.getByTestId("join-title").filter({ hasText: "full" }).waitFor();
  const full = await C.evaluate(async (c) => {
    const r = await fetch(`/api/rooms/${c}/join`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Eve" }) });
    return { status: r.status, body: await r.json() };
  }, code);
  assert(full.status === 409, "full room returns 409");
  log("A third player is told the room is full (HTTP 409)");

  // 4. Host sets target 3, both ready
  await A.getByRole("radio", { name: "3 pts" }).click();
  await B.getByRole("radio", { name: "3 pts", checked: true }).waitFor();
  await A.getByTestId("ready-button").click();
  await B.getByTestId("player-card-0").getByText("READY", { exact: true }).waitFor();
  await shot(B, "03-lobby-one-ready-desktop");
  await shot(A, "03-lobby-one-ready-mobile");
  await B.getByTestId("ready-button").click();
  await A.getByTestId("big-countdown").waitFor();
  await B.getByTestId("big-countdown").waitFor();
  await A.waitForTimeout(800);
  await shot(A, "04-countdown-mobile");
  log("Target set to 3; both ready; synchronized countdown started on both screens");

  // 5. Secret selection: letters stay private until both lock in
  await A.getByTestId("letter-grid").waitFor({ timeout: 8000 });
  await A.locator('[data-letter="B"]').click();
  await A.getByTestId("lock-button").click();
  await A.getByTestId("locked-panel").waitFor();
  const bView = await roomState(B, code);
  assert(bView.room.phase === "selecting", "still selecting");
  assert(bView.room.round.first === null, "P1 letter hidden from P2");
  assert(!JSON.stringify(bView).includes('"B"'), "no trace of B in P2's view");
  assert(bView.room.seats[0].locked === true, "P2 sees that P1 locked in");
  await B.getByText("Locked in").first().waitFor();
  await shot(B, "05-select-desktop");
  await B.locator('[data-letter="T"]').click();
  await shot(A, "05-select-locked-mobile");
  await B.getByTestId("lock-button").click();
  await A.getByTestId("first-letter").filter({ hasText: "B" }).waitFor();
  await A.getByTestId("last-letter").filter({ hasText: "T" }).waitFor();
  await B.getByTestId("first-letter").filter({ hasText: "B" }).waitFor();
  await shot(A, "06-reveal-mobile");
  log("Letters stayed secret, then B…T revealed simultaneously on both screens");

  // 6. Battle: invalid words, then a winner
  await A.locator('[data-testid="word-input"]:enabled').waitFor({ timeout: 6000 });
  await B.locator('[data-testid="word-input"]:enabled').waitFor({ timeout: 6000 });
  await submit(B, "cat");
  await B.getByTestId("word-error").filter({ hasText: "start with B" }).waitFor();
  await submit(B, "bxqt");
  await B.getByTestId("word-error").filter({ hasText: "dictionary" }).waitFor();
  await A.getByTestId("word-input").fill("boa");
  await shot(A, "07-battle-typing-mobile");
  await submit(A, "bxqt");
  await A.getByTestId("word-error").filter({ hasText: "already tried" }).waitFor();
  await shot(B, "07-battle-error-desktop");
  await submit(A, "boat");
  await A.getByTestId("round-winner").filter({ hasText: "You got it" }).waitFor();
  await B.getByTestId("round-winner").filter({ hasText: "Alice got it" }).waitFor();
  await A.waitForTimeout(700);
  await shot(A, "08-result-winner-mobile");
  await shot(B, "08-result-loser-desktop");
  // Late submission from Bob is rejected by the server.
  const late = await B.evaluate(async (c) => {
    const s = JSON.parse(localStorage.getItem(`lc:session:${c}`));
    const r = await fetch(`/api/rooms/${c}/action`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-lc-player": s.playerId, "x-lc-token": s.token },
      body: JSON.stringify({ type: "submit", word: "bat", round: 1 }),
    });
    return r.json();
  }, code);
  assert(late.result && late.result.ok === false, "late submission rejected");
  let v = await roomState(A, code);
  assert(v.room.seats[0].score === 1 && v.room.seats[1].score === 0, "score 1-0");
  log("Invalid/duplicate words rejected with friendly errors; Alice won with BOAT; late word rejected; score 1–0");

  // 7. Forged score / client tampering is impossible: unknown actions rejected.
  const forged = await B.evaluate(async (c) => {
    const s = JSON.parse(localStorage.getItem(`lc:session:${c}`));
    const r = await fetch(`/api/rooms/${c}/action`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-lc-player": s.playerId, "x-lc-token": "forged-token" },
      body: JSON.stringify({ type: "next" }),
    });
    return r.status;
  }, code);
  assert(forged === 403, "forged token rejected");
  log("Requests with a forged session token are rejected (403)");

  // 8. Refresh during results keeps the seat
  await B.reload();
  await B.getByTestId("round-result").waitFor();
  log("Bob refreshed his browser and was restored to the same seat");

  // 9. Next round via both pressing "Next round"; round 2 is a draw
  await A.getByTestId("next-round").click();
  await B.getByTestId("next-round").click();
  await playToBattle("Q", "J");
  await A.getByTestId("round-winner").filter({ hasText: "draw" }).waitFor({ timeout: 20000 });
  await B.getByTestId("round-winner").filter({ hasText: "draw" }).waitFor();
  await shot(A, "09-result-draw-mobile");
  v = await roomState(A, code);
  assert(v.room.seats[0].score === 1 && v.room.seats[1].score === 0, "draw gives no points");
  log("Round 2: nobody found a Q…J word in 15s — draw, no points");

  // 10. Round 3 auto-starts (no button presses); same letters allowed; Bob wins
  await playToBattle("A", "A");
  await B.getByText("Same letter twice").waitFor();
  await submit(B, "area");
  await B.getByTestId("round-winner").filter({ hasText: "You got it" }).waitFor();
  log("Round 3 started automatically; both picked A; Bob won with AREA (1–1)");

  // 11. Rounds 4 & 5: Alice wins the match 3–1
  for (const [f, l, w] of [["S", "T", "sat"], ["P", "N", "pen"]]) {
    await A.getByTestId("next-round").click();
    await B.getByTestId("next-round").click();
    await playToBattle(f, l);
    await submit(A, w);
    await A.getByTestId("round-winner").or(A.getByTestId("match-winner")).first().waitFor();
  }
  await A.getByTestId("match-winner").filter({ hasText: "You win" }).waitFor();
  await B.getByTestId("match-winner").filter({ hasText: "Alice wins" }).waitFor();
  await A.waitForTimeout(900);
  await shot(A, "10-match-over-winner-mobile");
  await shot(B, "10-match-over-loser-desktop");
  log("Alice reached 3 points and won the match; both see the match-over screen");

  // 12. Play again → new match → Bob leaves mid-match → Alice wins by default
  await A.getByTestId("play-again").click();
  await B.getByTestId("play-again").click();
  await A.getByTestId("big-countdown").waitFor();
  v = await roomState(A, code);
  assert(v.room.seats[0].score === 0 && v.room.round.number === 1, "rematch reset scores");
  B.on("dialog", (d) => d.accept());
  await B.getByTestId("leave-button").click();
  await B.waitForURL(`${BASE}/`);
  await A.getByTestId("match-over").waitFor();
  await A.getByText("Bob left the game").waitFor();
  log("Rematch started with scores reset; Bob left mid-match and Alice was awarded the win");

  // 13. Return to lobby; slot is free again
  await A.getByTestId("return-lobby").click();
  await A.getByTestId("empty-slot").waitFor();
  log("Alice returned to the lobby and the second seat is open again");

  // 14. Unknown room
  await C.goto(`${BASE}/room/LC-ZZZZZ`);
  await C.getByRole("heading", { name: "Room not found" }).waitFor();
  log("Unknown room codes show a friendly 'Room not found' screen");

  // How to play screenshot
  await C.setViewportSize({ width: 390, height: 844 });
  await C.goto(`${BASE}/how-to-play`);
  await C.waitForTimeout(600);
  await C.screenshot({ path: path.join(SHOTS, "11-how-to-play.png") });

  console.log(`\nALL ${step} E2E CHECKS PASSED`);
} catch (e) {
  console.error("\nE2E FAILED:", e.message);
  await shot(A, "fail-A").catch(() => {});
  await shot(B, "fail-B").catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
