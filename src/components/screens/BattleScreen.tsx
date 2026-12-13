"use client";
import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { TIMING } from "@/lib/game/config";
import type { RoomView } from "@/lib/game/types";
import type { SubmitResultDto } from "@/lib/client/api";
import { useServerNow } from "@/lib/client/clock";
import { Button } from "@/components/ui/Button";
import { Scoreboard } from "@/components/game/Scoreboard";
import { TimerBar } from "@/components/game/TimerRing";
import { WordPattern } from "@/components/game/WordPattern";
import { vibrate } from "@/components/game/confetti";

/** Reveal + word race. */
export function BattleScreen({
  view,
  act,
}: {
  view: RoomView;
  act: (a: Record<string, unknown>) => Promise<SubmitResultDto | null>;
}) {
  const { room, me } = view;
  const round = room.round!;
  const now = useServerNow(50);
  const [word, setWord] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const shake = useAnimationControls();
  const open = room.phase === "battle" || (round.battleStartsAt !== null && now >= round.battleStartsAt);
  const first = round.first ?? "?";
  const last = round.last ?? "?";
  const opp = me ? room.seats[me.seat === 0 ? 1 : 0] : null;

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const w = word.trim();
    if (!w || sending || !open) return;
    setSending(true);
    setError(null);
    try {
      const res = await act({ type: "submit", word: w, round: round.number });
      if (res && !res.ok) {
        setError(res.reason ?? "Not accepted.");
        vibrate(80);
        void shake.start({ x: [0, -12, 12, -8, 8, 0], transition: { duration: 0.4 } });
        inputRef.current?.select();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit.");
    } finally {
      setSending(false);
    }
  };

  const typed = word.trim().toUpperCase();
  const startOk = typed.length > 0 && typed[0] === first;
  const endOk = typed.length > 1 && typed[typed.length - 1] === last;
  const failed = (me?.attempts ?? []).filter((a) => !a.ok);

  return (
    <div className="flex flex-col gap-5 pb-6">
      <Scoreboard
        room={room}
        meSeat={me?.seat ?? null}
        status={(p) => (p.attempts ? `${p.attempts} ${p.attempts === 1 ? "try" : "tries"}` : open ? "Thinking…" : "Get ready")}
        center={<span className="text-[10px] font-black uppercase tracking-widest text-white/40">Round {round.number}</span>}
      />

      <div className="flex flex-col items-center gap-3 pt-2">
        <AnimatePresence mode="wait">
          <motion.div
            key={open ? "go" : "reveal"}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`text-sm font-black uppercase tracking-[0.3em] ${open ? "text-mint" : "shimmer-text"}`}
          >
            {open ? "Find a word — go!" : "Letters revealed!"}
          </motion.div>
        </AnimatePresence>
        <WordPattern first={round.first} last={round.last} typed={open ? word : undefined} />
        {round.first && round.first === round.last && (
          <span className="rounded-full bg-sun/15 px-3 py-1 text-xs font-bold text-sun">Same letter twice! ✨</span>
        )}
        {(round.autoPicked[0] || round.autoPicked[1]) && (
          <span className="text-xs text-white/40">
            {round.autoPicked[0] && round.autoPicked[1]
              ? "Both letters were picked at random"
              : `${room.seats[round.autoPicked[0] ? 0 : 1]?.name ?? "A player"} ran out of time — random letter`}
          </span>
        )}
      </div>

      <div className="mx-auto w-full max-w-xl">
        <div className="mb-2 flex items-center justify-between text-xs font-bold text-white/50">
          <span>{open ? "Time left" : "Starting…"}</span>
          <span className="tabular-nums" data-testid="battle-seconds">
            {open ? Math.max(0, Math.ceil(((round.battleEndsAt ?? 0) - now) / 1000)) : Math.max(0, Math.ceil(((round.battleStartsAt ?? 0) - now) / 1000))}s
          </span>
        </div>
        <TimerBar endsAt={open ? round.battleEndsAt : null} durationMs={TIMING.battleMs} now={now} />

        <motion.form animate={shake} onSubmit={submit} className="mt-5 flex flex-col gap-3">
          <div className="relative">
            <input
              ref={inputRef}
              value={word}
              onChange={(e) => {
                setWord(e.target.value.replace(/[^a-zA-Z]/g, "").slice(0, 32));
                setError(null);
              }}
              disabled={!open}
              placeholder={open ? `${first}…${last}` : "Wait for it…"}
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="send"
              aria-label="Your word"
              data-testid="word-input"
              className={`h-16 w-full rounded-2xl border-2 bg-ink-900/70 px-5 text-center text-3xl font-black uppercase tracking-[0.15em] outline-none transition placeholder:text-white/20 placeholder:tracking-[0.3em] disabled:opacity-50 ${
                error ? "border-rose-400/70" : "border-white/10 focus:border-grape focus:shadow-[0_0_0_4px_rgba(139,92,246,0.25)]"
              }`}
            />
            {typed && (
              <div className="pointer-events-none absolute inset-y-0 right-3 flex flex-col justify-center gap-0.5 text-[10px] font-black">
                <span className={startOk ? "text-mint" : "text-white/30"}>{startOk ? "✓" : "·"} {first}…</span>
                <span className={endOk ? "text-mint" : "text-white/30"}>{endOk ? "✓" : "·"} …{last}</span>
              </div>
            )}
          </div>
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="text-center text-sm font-semibold text-rose-300"
                data-testid="word-error"
                role="alert"
              >
                {error}
              </motion.div>
            )}
          </AnimatePresence>
          <Button type="submit" size="xl" disabled={!open || !word.trim()} loading={sending} data-testid="submit-word">
            Submit
          </Button>
        </motion.form>

        {failed.length > 0 && (
          <div className="mt-4 flex flex-wrap justify-center gap-1.5">
            {failed.map((a) => (
              <span key={a.word} className="rounded-lg bg-white/5 px-2 py-1 text-xs font-bold uppercase text-white/35 line-through">
                {a.word}
              </span>
            ))}
          </div>
        )}
        {opp && !opp.connected && (
          <p className="mt-4 text-center text-xs font-semibold text-amber-300">
            {opp.name} lost connection — waiting for them to come back…
          </p>
        )}
      </div>
    </div>
  );
}
