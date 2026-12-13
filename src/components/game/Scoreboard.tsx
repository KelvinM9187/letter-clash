"use client";
import { motion } from "framer-motion";
import type { PublicPlayer, PublicState } from "@/lib/game/types";
import { Avatar } from "@/components/ui/Avatar";

interface Props {
  room: PublicState;
  meSeat: 0 | 1 | null;
  /** Extra per-player status line (e.g. "Locked in", "2 tries"). */
  status?: (p: PublicPlayer) => React.ReactNode;
  center?: React.ReactNode;
}

/** Compact in-game header: both players, scores, and a center slot (timer / round). */
export function Scoreboard({ room, meSeat, status, center }: Props) {
  return (
    <div className="glass flex items-center gap-2 rounded-3xl p-2.5 sm:p-3" data-testid="scoreboard">
      <Side player={room.seats[0]} seat={0} isMe={meSeat === 0} status={status} target={room.targetScore} />
      <div className="flex shrink-0 flex-col items-center px-1">
        {center ?? <span className="text-xs font-black text-white/40">VS</span>}
      </div>
      <Side player={room.seats[1]} seat={1} isMe={meSeat === 1} status={status} target={room.targetScore} reverse />
    </div>
  );
}

function Side({
  player,
  seat,
  isMe,
  status,
  target,
  reverse,
}: {
  player: PublicPlayer | null;
  seat: 0 | 1;
  isMe: boolean;
  status?: Props["status"];
  target: number;
  reverse?: boolean;
}) {
  if (!player) return <div className="flex-1" />;
  return (
    <div className={`flex min-w-0 flex-1 items-center gap-2 ${reverse ? "flex-row-reverse text-right" : ""}`}>
      <div className="relative">
        <Avatar avatar={player.avatar} size={44} ring={seat === 0 ? "p1" : "p2"} dim={!player.connected} />
        {!player.connected && (
          <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded bg-amber-400 px-1 text-[8px] font-black text-ink-900">
            OFFLINE
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className={`flex items-center gap-1 ${reverse ? "justify-end" : ""}`}>
          <span className="truncate text-sm font-bold">{player.name}</span>
          {isMe && <span className="shrink-0 rounded bg-white/15 px-1 text-[9px] font-bold">YOU</span>}
        </div>
        <div className={`flex items-center gap-1.5 ${reverse ? "justify-end" : ""}`}>
          <motion.span
            key={player.score}
            initial={{ scale: 1.8, color: "#fcd34d" }}
            animate={{ scale: 1, color: "#ffffff" }}
            className="text-2xl font-black tabular-nums leading-none"
            data-testid={`score-${seat}`}
          >
            {player.score}
          </motion.span>
          <span className="text-[10px] font-bold text-white/35">/ {target}</span>
        </div>
        {status && <div className="mt-0.5 truncate text-[11px] font-semibold text-white/55">{status(player)}</div>}
      </div>
    </div>
  );
}
