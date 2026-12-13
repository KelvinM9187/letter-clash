# ⚔️ LETTER CLASH

**Think Fast. Find the Word. Beat Your Opponent.**

A real-time, two-player word battle for phones and desktops. Each player secretly picks a letter. Player 1's letter becomes the **first** letter, Player 2's the **last**. Both letters are revealed at the same moment, and the first player to submit a real English word that fits (`B _ _ _ T` → BAT, BOAT, BEST…) wins the round. First to 5 points (host-configurable: 3/5/7/10) wins the match.

| Home | Lobby | Secret pick | Battle | Result |
|---|---|---|---|---|
| ![](docs/screenshots/01-home-mobile.png) | ![](docs/screenshots/03-lobby-one-ready-mobile.png) | ![](docs/screenshots/05-select-locked-mobile.png) | ![](docs/screenshots/07-battle-typing-mobile.png) | ![](docs/screenshots/08-result-winner-mobile.png) |

Stack: **Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Framer Motion · Supabase (Postgres + Realtime) · Vercel**

---

## Quick start (local, no accounts needed)

```bash
npm install
npm run dev          # http://localhost:3000
```

With no environment variables the app runs in **development mode**: rooms live in server memory and realtime updates use Server-Sent Events. Open two browsers (or a normal and a private window) to play against yourself. Phones on the same Wi-Fi can join via `http://<your-computer-ip>:3000`.

> Development mode is for one machine only. To play over the internet (and on Vercel) you need Supabase. That takes about 10 minutes and is described below.

---

## Play with a friend over the internet (Supabase + Vercel)

### 1. Create the Supabase project

1. Sign up at [supabase.com](https://supabase.com) and create a new project (the free tier is fine).
2. Open **SQL Editor → New query**, paste the whole of [`supabase/migrations/20261213000000_letter_clash.sql`](supabase/migrations/20261213000000_letter_clash.sql) and press **Run**.
   This creates the tables, the security rules, Realtime publication and the server functions.
   *(Or with the Supabase CLI: `npx supabase link --project-ref <ref>` then `npx supabase db push`.)*
3. Open **Project Settings → API** (or **API Keys**) and copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / publishable** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role / secret** key → `SUPABASE_SERVICE_ROLE_KEY` (**server only**, never share it)

To test locally against Supabase, copy `.env.example` to `.env.local`, fill in the three values and run `npm run dev`.

### 2. Deploy to Vercel

1. Push this folder to a GitHub repository.
2. On [vercel.com](https://vercel.com) choose **Add New → Project**, import the repository (framework is detected as Next.js).
3. Under **Environment Variables** add the three variables above, then click **Deploy**.
4. Open the deployed URL on your phone → **Create game** → **Invite** (WhatsApp) → your friend taps the link → both press **I'm ready!**

If the Supabase variables are missing on Vercel, the API refuses to run and shows a clear "Server not configured" error. It does not silently lose rooms.

### Optional: clean up old rooms

Rooms are tiny, but you can delete idle ones automatically. Enable the `pg_cron` extension (Database → Extensions) and run:

```sql
select cron.schedule('lc-cleanup', '0 * * * *', $$select public.lc_cleanup_stale(24)$$);
```

---

## How it works

```
Browser A ──POST /api/rooms/:code/action──▶ ┐
                                           │  Next.js route handlers (trusted server)
Browser B ──POST /api/rooms/:code/action──▶ ┤   1. load state            ┌──────────────┐
                                           │   2. advance by SERVER clock│  lc_games    │ private (RLS: no access)
                                           │   3. validate + apply      ─▶│  (secrets)   │
                                           │   4. save (optimistic lock) │ lc_rooms_    │ public projection
                                           ┘   5. publish public view    │  public      │──Realtime──▶ both browsers
                                                                         └──────────────┘
```

- **Game engine:** `src/lib/game/engine.ts` contains pure, deterministic functions (no I/O). All rules live there and are unit-tested. It could run unchanged inside a Supabase Edge Function.
- **Server:** `src/lib/server/rooms.ts` handles load → `advance()` → action → save with **optimistic concurrency**. It retries on conflict, so two simultaneous requests can never both apply.
- **Storage:** `src/lib/server/store/`, Supabase in production and an in-memory store in development, behind one interface.
- **Realtime:** browsers subscribe (anon key) to `lc_rooms_public` via Supabase Realtime `postgres_changes`. That row holds only the sanitised view. Heartbeat responses double as a safety net if a realtime message is missed.
- **Clock sync:** every response carries `serverNow`. Clients estimate the offset (NTP-style, lowest round-trip time) and render all countdowns in server time. Browser timers only *ask* the server to advance (`tick`). The server decides from its own clock.

### Game flow (server phases)

`lobby` → (both ready) → `countdown` 3s → `selecting` 10s → `reveal` 2s → `battle` 15s → `result` 6s → next round… → `match_over`

### Fairness & security

| Concern | How it is handled |
|---|---|
| Secret letters | Stored only in `lc_games` (RLS enabled, no policies, so anon can't read it). The public view shows `locked: true` but never the letter until the `reveal` phase. Each player's own letter comes only in their authenticated response. |
| Changing a locked letter | Rejected by the engine. |
| Who wins | The server validates every word (start letter, end letter, ≥2 letters, letters only, dictionary, not already tried this round, within the timer) and awards the round. |
| Near-simultaneous submissions | The receipt time is captured when the request arrives. Commits are serialised by version checks. If a valid word that arrived *earlier* is processed just after a rival's commit (within 2s), it overturns the result. **Earliest server receipt wins.** A word received before the buzzer but processed just after it still counts. |
| Submitting after the round | Rejected (`receivedAt > battleEndsAt`, or the round is over). |
| Spam / double submit | Duplicate words are rejected, attempts are capped per round, and the button is disabled while a submission is in flight. |
| Score tampering | Clients never send scores. Scores are recomputed from a snapshot at round start. |
| Identity | Anonymous session: random player id + secret token, with only the SHA-256 hash stored server-side. Forged tokens get `403`. |
| Room codes | `LC-XXXXX` from a 31-symbol alphabet (no 0/O/1/I/L), ≈28.6M combinations, with a uniqueness check on insert. |
| Write access | Anon key: read-only on `lc_rooms_public`, no access to `lc_games`, cannot execute the game SQL functions. Only the service role can write. |

### Edge cases

| Situation | Behaviour |
|---|---|
| Player disconnects in lobby | Card shows "Reconnecting…", ready is cleared, and they are removed after 60s (the guest becomes host if the host left). |
| Player disconnects mid-round | Opponent sees an "OFFLINE" badge and the timers keep running. Back within 45s → seamless. Otherwise → forfeit, and the opponent wins the match. |
| Browser refresh | Session token in localStorage resumes the same seat and state. |
| Leaving mid-match | Confirmation prompt, then the opponent wins ("X left the game"). |
| Invalid word | Friendly message and a shake animation. The round continues. |
| Same letter chosen | Allowed ("Same letter twice! ✨"), e.g. A…A → AREA. |
| No letter picked in time | The highlighted (tentative) letter is used, otherwise a random friendly letter. |
| Nobody finds a word | Draw, no points, with example answers shown. |
| Third player joins | "This room is full" (`409`). |
| Unknown or expired code | "Room not found" screen. |

### Dictionary

Validation uses ~275k English words ([an-array-of-english-words](https://github.com/words/an-array-of-english-words), MIT) plus SCOWL common words with US/UK spellings ([wordlist-english](https://github.com/jacksonrayhamilton/wordlist-english), MIT). Both are bundled on the server, so checks are instant and can't be tampered with. Post-round hints use only the SCOWL "common" tiers, so they suggest familiar words.

---

## Testing

```bash
npm test            # engine unit tests (17): secrecy, locking, validation, tie-break, draw, forfeit, rematch…
npm run typecheck
npm run build && npm start        # then, in another terminal:
npm run e2e                       # two real browser sessions play a full match (needs Playwright + Chromium)
```

The end-to-end test (`tests/e2e/two-players.mjs`) drives a phone-sized and a desktop-sized browser through: create → join via invite link → full-room rejection → host config → ready → synchronized countdown → secret selection (asserting the opponent's letter is absent from the other player's data) → simultaneous reveal → invalid/duplicate words → win → late-word rejection → forged-token rejection → refresh → draw → auto-advance → same letter → match win → rematch → leave mid-match → back to lobby. It passes in both development mode and against a real (local) Supabase stack (`npx supabase start`, which needs Docker).

---

## Project structure

```
src/
  app/                    Next.js routes (pages + API)
    api/rooms/…           create · get · join · action · away (beacon) · events (dev SSE)
    room/[code]/          the game room (lobby → match)
    how-to-play/
  components/
    ui/                   Button, Avatar, Logo, Background, Toast, Icons
    game/                 PlayerCard, TimerRing/TimerBar, BigCountdown, LetterGrid, WordPattern,
                          Scoreboard, ProfileEditor, AvatarPicker, confetti
    screens/              Home, Lobby, Countdown, Select, Battle, Result/MatchOver, JoinGate, HowToPlay
  lib/
    game/                 engine.ts (rules), types.ts, config.ts (timings), avatars.ts — shared, pure
    server/               rooms.ts (service), dictionary, session, store/{supabase,memory}
    client/               useRoom hook, api, clock sync, profile/session storage, supabase client
supabase/migrations/      database schema, RLS and functions
tests/                    unit + e2e
```

## Extending it

The design leaves room for the roadmap:

- **Voice mode / speech recognition:** produce a string from the Web Speech API and send the same `submit` action. The server is input-agnostic.
- **Matchmaking / tournaments / leaderboards / profiles:** add tables keyed by player id. `GameStore` and the engine stay unchanged. Upgrading anonymous sessions to Supabase Auth only touches `session.ts` and `authenticate()`.
- **Languages / difficulty:** `Dictionary` is an interface, so you can inject a per-room dictionary. Timings live in `config.ts`.

## Known limitations

- Player sessions are anonymous, server-issued tokens rather than Supabase Auth accounts. Clearing browser storage loses your seat.
- Disconnects are detected by heartbeats, so the opponent sees "Reconnecting…" after about 12s (immediately when a tab is closed, via `sendBeacon`).
- In the rare tie-break case, the player who was overturned may briefly see their own win before the corrected result arrives (within milliseconds).
- Development mode (no Supabase) works only with a single long-running server, not on Vercel.
