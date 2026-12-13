"use client";
import { AnimatePresence, motion } from "framer-motion";
import type { PublicPlayer } from "@/lib/game/types";
import { Avatar } from "@/components/ui/Avatar";
import { CheckIcon, CrownIcon } from "@/components/ui/Icons";

interface Props {
  player: PublicPlayer | null;
  seat: 0 | 1;
  isMe: boolean;
}

/** Waiting-room player slot. */
export function PlayerCard({ player, seat, isMe }: Props) {
  const accent = seat === 0 ? "from-grape/30" : "from-cyan/25";
  if (!player) return <EmptySlot />;
  const ready = player.ready;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 24 }}
      className={`glass relative flex w-full flex-row items-center gap-4 overflow-hidden rounded-3xl p-4 md:flex-col md:gap-3 md:p-6 md:pt-7 ${
        ready ? "border-mint/40!" : ""
      }`}
      data-testid={`player-card-${seat}`}
    >
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${ready ? "from-mint/20" : accent} to-transparent opacity-80`} />
      {ready && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="pointer-events-none absolute -inset-px rounded-3xl shadow-[inset_0_0_40px_-10px_rgba(52,245,197,0.6)]"
        />
      )}
      <div className="relative">
        {ready && <span className="absolute inset-0 animate-pulse-ring rounded-full bg-mint/40" />}
        <Avatar avatar={player.avatar} size={76} ring={ready ? "ready" : seat === 0 ? "p1" : "p2"} dim={!player.connected} className="md:h-[104px]! md:w-[104px]!" />
        <AnimatePresence>
          {ready && (
            <motion.div
              initial={{ scale: 0, rotate: -90 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 18 }}
              className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full border-4 border-ink-900 bg-mint text-ink-900"
            >
              <CheckIcon className="h-4 w-4" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="relative min-w-0 flex-1 md:flex md:flex-col md:items-center">
        <div className="flex items-center gap-1.5 md:justify-center">
          <span className="truncate text-lg font-extrabold md:text-xl" data-testid={`player-name-${seat}`}>
            {player.name}
          </span>
          {isMe && <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white/80">You</span>}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 md:justify-center">
          {player.isHost && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sun/15 px-2 py-0.5 text-[11px] font-bold text-sun">
              <CrownIcon className="h-3 w-3" /> HOST
            </span>
          )}
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${seat === 0 ? "bg-grape/20 text-grape-light" : "bg-cyan/15 text-cyan"}`}
          >
            P{seat + 1} · {seat === 0 ? "FIRST" : "LAST"} LETTER
          </span>
        </div>
        <div className="mt-2 flex items-center gap-3 md:mt-3 md:flex-col md:gap-2">
          <ConnectionDot connected={player.connected} />
          <ReadyPill ready={ready} />
        </div>
      </div>
    </motion.div>
  );
}

export function ConnectionDot({ connected }: { connected: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${connected ? "text-white/60" : "text-amber-300"}`}>
      <span className="relative flex h-2 w-2">
        {connected && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint opacity-60" />}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${connected ? "bg-mint" : "bg-amber-400"}`} />
      </span>
      {connected ? "Online" : "Reconnecting…"}
    </span>
  );
}

function ReadyPill({ ready }: { ready: boolean }) {
  return (
    <motion.span
      key={String(ready)}
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black tracking-wider ${
        ready ? "bg-mint text-ink-900 shadow-[0_0_20px_-2px_rgba(52,245,197,0.8)]" : "bg-white/10 text-white/50"
      }`}
    >
      {ready ? (
        <>
          <CheckIcon className="h-3.5 w-3.5" /> READY
        </>
      ) : (
        "NOT READY"
      )}
    </motion.span>
  );
}

function EmptySlot() {
  return (
    <motion.div
      layout
      className="relative flex w-full flex-row items-center gap-4 rounded-3xl border-2 border-dashed border-white/15 bg-white/[0.02] p-4 md:flex-col md:gap-3 md:p-6 md:pt-7"
      data-testid="empty-slot"
    >
      <div className="relative grid h-[76px] w-[76px] shrink-0 place-items-center md:h-[104px] md:w-[104px]">
        <span className="absolute inset-0 animate-pulse-ring rounded-full border-2 border-grape/50" />
        <span className="absolute inset-0 animate-pulse-ring rounded-full border-2 border-cyan/40 [animation-delay:1s]" />
        <div className="grid h-full w-full place-items-center rounded-full bg-white/5 text-3xl font-black text-white/30">?</div>
      </div>
      <div className="flex-1 md:text-center">
        <div className="text-lg font-bold text-white/70">
          Waiting for opponent
          <WaitingDots />
        </div>
        <div className="mt-1 text-sm text-white/40">Share the room code to invite a friend</div>
      </div>
    </motion.div>
  );
}

export function WaitingDots() {
  return (
    <span className="inline-flex w-6">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          animate={{ opacity: [0.2, 1, 0.2] }}
          transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
        >
          .
        </motion.span>
      ))}
    </span>
  );
}
