"use client";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import type { RoomView } from "@/lib/game/types";
import { useServerNow } from "@/lib/client/clock";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { CrownIcon } from "@/components/ui/Icons";
import { useToast } from "@/components/ui/Toast";
import { Scoreboard } from "@/components/game/Scoreboard";
import { burst, celebrate, vibrate } from "@/components/game/confetti";

type Act = (a: Record<string, unknown>) => Promise<unknown>;

function WordTiles({ word }: { word: string }) {
  return (
    <div className="flex flex-wrap justify-center gap-1.5" data-testid="winning-word">
      {word.toUpperCase().split("").map((l, i) => (
        <motion.span
          key={i}
          initial={{ y: 30, opacity: 0, rotate: -15 }}
          animate={{ y: 0, opacity: 1, rotate: 0 }}
          transition={{ delay: 0.2 + i * 0.06, type: "spring", stiffness: 400, damping: 16 }}
          className={`grid h-12 w-11 place-items-center rounded-xl text-2xl font-black sm:h-14 sm:w-12 sm:text-3xl ${
            i === 0 ? "tile-hot" : i === word.length - 1 ? "tile-cool" : "tile"
          }`}
        >
          {l}
        </motion.span>
      ))}
    </div>
  );
}

function Examples({ words, title }: { words: string[]; title: string }) {
  if (!words.length) return null;
  return (
    <div className="text-center">
      <div className="text-[11px] font-bold uppercase tracking-widest text-white/40">{title}</div>
      <div className="mt-1.5 flex flex-wrap justify-center gap-1.5">
        {words.map((w) => (
          <span key={w} className="rounded-lg bg-white/8 px-2.5 py-1 text-sm font-bold uppercase text-white/70">
            {w}
          </span>
        ))}
      </div>
    </div>
  );
}

export function ResultScreen({ view, act }: { view: RoomView; act: Act }) {
  const { room, me } = view;
  const round = room.round!;
  const now = useServerNow(200);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const winner = round.winner ? room.seats[round.winner.seat] : null;
  const iWon = !!round.winner && round.winner.seat === me?.seat;
  const myself = me ? room.seats[me.seat] : null;
  const opp = me ? room.seats[me.seat === 0 ? 1 : 0] : null;
  const secs = room.phaseEndsAt ? Math.max(0, Math.ceil((room.phaseEndsAt - now) / 1000)) : 0;
  const celebrated = useRef<string | null>(null);

  useEffect(() => {
    const key = `${round.number}-${round.winner?.seat}`;
    if (celebrated.current === key) return;
    celebrated.current = key;
    if (iWon) {
      burst();
      vibrate([30, 40, 30]);
    }
  }, [iWon, round.number, round.winner?.seat]);

  const run = async (a: Record<string, unknown>) => {
    setBusy(true);
    try {
      await act(a);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Something went wrong", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 pb-6">
      <Scoreboard room={room} meSeat={me?.seat ?? null} />
      <motion.section
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 20 }}
        className="glass relative mx-auto flex w-full max-w-xl flex-col items-center gap-4 overflow-hidden rounded-[2rem] p-6 text-center"
        data-testid="round-result"
      >
        <div className={`pointer-events-none absolute inset-0 ${iWon ? "bg-[radial-gradient(circle_at_50%_0%,rgba(252,211,77,0.25),transparent_60%)]" : "bg-[radial-gradient(circle_at_50%_0%,rgba(139,92,246,0.25),transparent_60%)]"}`} />
        <div className="relative text-xs font-black uppercase tracking-[0.35em] text-white/50">Round {round.number}</div>
        {winner ? (
          <>
            <div className="relative">
              <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }} className="absolute -top-7 left-1/2 -translate-x-1/2 text-sun">
                <CrownIcon className="h-8 w-8 drop-shadow-[0_0_12px_rgba(252,211,77,0.8)]" />
              </motion.div>
              <Avatar avatar={winner.avatar} size={96} ring="winner" />
            </div>
            <h2 className="relative text-3xl font-black" data-testid="round-winner">
              {iWon ? "You got it!" : `${winner.name} got it!`}
            </h2>
            <WordTiles word={round.winner!.word} />
            <div className="relative text-sm text-white/60">+1 point to {iWon ? "you" : winner.name}</div>
            <Examples words={round.examples} title="Other answers" />
          </>
        ) : (
          <>
            <div className="text-6xl">⏰</div>
            <h2 className="text-3xl font-black" data-testid="round-winner">Time's up — it's a draw!</h2>
            <p className="text-sm text-white/55">
              Nobody found a word for{" "}
              <b>
                {round.first}…{round.last}
              </b>
              . No points this round.
            </p>
            <Examples words={round.examples} title="You could have played" />
          </>
        )}
      </motion.section>

      <div className="mx-auto flex w-full max-w-xl flex-col gap-2">
        <Button size="xl" onClick={() => run({ type: "next" })} disabled={myself?.wantsNext} loading={busy} data-testid="next-round">
          {myself?.wantsNext ? `Waiting for ${opp?.name ?? "opponent"}…` : `Next round (${secs})`}
        </Button>
        {opp?.wantsNext && !myself?.wantsNext && <p className="text-center text-xs text-mint">{opp.name} is ready for the next round</p>}
        <Button variant="ghost" size="md" onClick={() => run({ type: "lobby" })} data-testid="return-lobby">
          Return to lobby
        </Button>
      </div>
    </div>
  );
}

export function MatchOverScreen({ view, act, onHome }: { view: RoomView; act: Act; onHome: () => void }) {
  const { room, me } = view;
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const winnerSeat = room.matchWinner;
  const winner = winnerSeat !== null ? room.seats[winnerSeat] : null;
  const iWon = winnerSeat !== null && winnerSeat === me?.seat;
  const myself = me ? room.seats[me.seat] : null;
  const opp = me ? room.seats[me.seat === 0 ? 1 : 0] : null;
  const celebrated = useRef(false);
  const lastRound = room.round;

  useEffect(() => {
    if (iWon && !celebrated.current) {
      celebrated.current = true;
      celebrate(3000);
      vibrate([40, 60, 40, 60, 120]);
    }
  }, [iWon]);

  const run = async (a: Record<string, unknown>) => {
    setBusy(true);
    try {
      await act(a);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Something went wrong", "error");
    } finally {
      setBusy(false);
    }
  };

  const scores = room.seats.map((p) => p?.score ?? 0);
  const reason =
    room.matchEndReason === "left"
      ? `${room.departedName ?? "Your opponent"} left the game.`
      : room.matchEndReason === "forfeit"
        ? `${room.departedName ?? "Your opponent"} disconnected and forfeited.`
        : null;

  return (
    <div className="flex flex-col items-center gap-5 pb-6" data-testid="match-over">
      <motion.div
        initial={{ scale: 0, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 200, damping: 12 }}
        className="text-7xl drop-shadow-[0_0_30px_rgba(252,211,77,0.6)]"
      >
        {iWon ? "🏆" : "🎖️"}
      </motion.div>
      <div className="text-center">
        <div className="text-xs font-black uppercase tracking-[0.35em] text-white/50">Match over</div>
        <h2 className="mt-1 text-4xl font-black sm:text-5xl" data-testid="match-winner">
          {iWon ? <span className="text-gradient">You win!</span> : `${winner?.name ?? "Opponent"} wins!`}
        </h2>
        {reason && <p className="mt-2 text-sm text-amber-300">{reason}</p>}
      </div>

      <div className="glass flex w-full max-w-xl items-center justify-around rounded-[2rem] p-5">
        {[0, 1].map((s) => {
          const p = room.seats[s as 0 | 1];
          return (
            <div key={s} className="flex flex-col items-center gap-2">
              {p ? (
                <Avatar avatar={p.avatar} size={72} ring={winnerSeat === s ? "winner" : "muted"} />
              ) : (
                <div className="grid h-[72px] w-[72px] place-items-center rounded-full bg-white/5 text-white/30">👋</div>
              )}
              <div className="max-w-28 truncate text-sm font-bold">{p?.name ?? room.departedName ?? "Left"}</div>
              <div className="text-4xl font-black tabular-nums">{scores[s]}</div>
            </div>
          );
        })}
      </div>

      {lastRound?.winner && room.matchEndReason === "score" && (
        <p className="text-sm text-white/55">
          Winning word: <b className="uppercase text-white">{lastRound.winner.word}</b>
        </p>
      )}

      {room.history.length > 0 && (
        <div className="w-full max-w-xl">
          <div className="mb-2 text-center text-[11px] font-bold uppercase tracking-widest text-white/40">Rounds</div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {room.history.map((h) => (
              <span
                key={h.number}
                className={`rounded-lg px-2 py-1 text-xs font-bold uppercase ${
                  h.winnerSeat === null ? "bg-white/5 text-white/40" : h.winnerSeat === 0 ? "bg-grape/20 text-grape-light" : "bg-cyan/15 text-cyan"
                }`}
              >
                {h.word ?? `${h.first}…${h.last} ✕`}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex w-full max-w-xl flex-col gap-2">
        {opp ? (
          <Button size="xl" onClick={() => run({ type: "next" })} disabled={myself?.wantsNext} loading={busy} data-testid="play-again">
            {myself?.wantsNext ? `Waiting for ${opp.name}…` : "Play again"}
          </Button>
        ) : null}
        {opp?.wantsNext && !myself?.wantsNext && <p className="text-center text-xs text-mint">{opp.name} wants a rematch!</p>}
        <Button variant="secondary" size="lg" onClick={() => run({ type: "lobby" })} data-testid="return-lobby">
          Return to lobby
        </Button>
        <Button variant="ghost" size="md" onClick={onHome}>
          Home
        </Button>
      </div>
    </div>
  );
}
