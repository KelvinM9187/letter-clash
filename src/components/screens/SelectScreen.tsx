"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { TIMING } from "@/lib/game/config";
import type { RoomView } from "@/lib/game/types";
import { useServerNow } from "@/lib/client/clock";
import { Button } from "@/components/ui/Button";
import { LockIcon } from "@/components/ui/Icons";
import { useToast } from "@/components/ui/Toast";
import { LetterGrid } from "@/components/game/LetterGrid";
import { Scoreboard } from "@/components/game/Scoreboard";
import { TimerRing } from "@/components/game/TimerRing";
import { WordPattern } from "@/components/game/WordPattern";
import { WaitingDots } from "@/components/game/PlayerCard";

export function SelectScreen({ view, act }: { view: RoomView; act: (a: Record<string, unknown>) => Promise<unknown> }) {
  const { room, me } = view;
  const now = useServerNow(100);
  const toast = useToast();
  const [picked, setPicked] = useState<string | null>(me?.letter ?? null);
  const [locking, setLocking] = useState(false);
  const locked = !!me?.locked;
  const seat = me?.seat ?? 0;
  const opp = room.seats[seat === 0 ? 1 : 0];

  useEffect(() => {
    if (me?.letter) setPicked(me.letter);
  }, [me?.letter]);

  const choose = (l: string) => {
    if (locked) return;
    setPicked(l);
    // Store as tentative on the server so it counts if time runs out.
    void act({ type: "select", letter: l, lock: false }).catch(() => {});
  };

  const lock = async () => {
    if (!picked) return;
    setLocking(true);
    try {
      await act({ type: "select", letter: picked, lock: true });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not lock in", "error");
    } finally {
      setLocking(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 pb-6">
      <Scoreboard
        room={room}
        meSeat={me?.seat ?? null}
        status={(p) =>
          p.locked ? (
            <span className="inline-flex items-center gap-1 text-mint">
              <LockIcon className="h-3 w-3" /> Locked in
            </span>
          ) : (
            <span>
              Choosing
              <WaitingDots />
            </span>
          )
        }
        center={<TimerRing endsAt={room.phaseEndsAt} durationMs={TIMING.selectMs} now={now} size={56} />}
      />

      <div className="text-center">
        <h2 className="text-2xl font-black sm:text-3xl">Pick your secret letter</h2>
        <p className="mt-1 text-sm text-white/55">
          It will be the{" "}
          <b className={seat === 0 ? "text-grape-light" : "text-cyan"}>{seat === 0 ? "FIRST" : "LAST"} letter</b> of the word.{" "}
          {opp?.name ?? "Your opponent"} can't see it.
        </p>
      </div>

      <WordPattern
        size="md"
        first={seat === 0 ? picked : null}
        last={seat === 1 ? picked : null}
        highlight={seat as 0 | 1}
      />

      <AnimatePresence mode="wait">
        {locked ? (
          <motion.div
            key="locked"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass mx-auto mt-2 flex w-full max-w-md flex-col items-center gap-3 rounded-3xl p-6 text-center"
            data-testid="locked-panel"
          >
            <div className="grid h-14 w-14 place-items-center rounded-full bg-mint/15 text-mint">
              <LockIcon className="h-7 w-7" />
            </div>
            <div className="text-xl font-black">
              Locked in: <span className="text-gradient">{me?.letter}</span>
            </div>
            <div className="text-sm text-white/55">
              {opp?.locked ? (
                "Both locked — revealing…"
              ) : (
                <>
                  Waiting for {opp?.name ?? "opponent"}
                  <WaitingDots />
                </>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div key="grid" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mx-auto w-full max-w-xl">
            <LetterGrid selected={picked} onSelect={choose} />
            <Button
              size="xl"
              className="mt-5 w-full"
              disabled={!picked}
              loading={locking}
              onClick={lock}
              icon={<LockIcon />}
              data-testid="lock-button"
            >
              {picked ? `Lock in ${picked}` : "Choose a letter"}
            </Button>
            <p className="mt-2 text-center text-xs text-white/40">If time runs out, your highlighted letter is used (or a random one).</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
