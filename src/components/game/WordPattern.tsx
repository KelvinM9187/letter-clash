"use client";
import { motion } from "framer-motion";

interface Props {
  first: string | null;
  last: string | null;
  /** Letters typed so far, shown between the fixed tiles. */
  typed?: string;
  size?: "md" | "lg";
  /** Which side to highlight while hidden (letter selection preview). */
  highlight?: 0 | 1;
}

/** B _ _ _ T — the revealed puzzle. */
export function WordPattern({ first, last, typed, size = "lg", highlight }: Props) {
  const tile = size === "lg" ? "h-20 w-20 text-5xl sm:h-24 sm:w-24 sm:text-6xl rounded-2xl" : "h-14 w-14 text-3xl rounded-xl";
  const middle = typed && typed.length > 2 ? typed.slice(1, -1).toUpperCase() : null;
  return (
    <div className="flex items-center justify-center gap-2 sm:gap-3" data-testid="word-pattern">
      <FlipTile letter={first} className={tile} tone="hot" delay={0} pulse={highlight === 0} />
      <div className="flex min-w-[64px] items-center justify-center gap-1.5 px-1 sm:min-w-[100px]">
        {middle ? (
          <span className="max-w-[40vw] truncate text-2xl font-black tracking-[0.2em] text-white/80 sm:text-3xl">{middle}</span>
        ) : (
          [0, 1, 2].map((i) => (
            <motion.span
              key={i}
              animate={{ opacity: [0.3, 0.8, 0.3] }}
              transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.2 }}
              className={`block rounded-full bg-white/50 ${size === "lg" ? "h-2 w-6 sm:w-8" : "h-1.5 w-4"}`}
            />
          ))
        )}
      </div>
      <FlipTile letter={last} className={tile} tone="cool" delay={0.15} pulse={highlight === 1} />
    </div>
  );
}

function FlipTile({ letter, className, tone, delay, pulse }: { letter: string | null; className: string; tone: "hot" | "cool"; delay: number; pulse?: boolean }) {
  return (
    <div className={`relative [perspective:600px] ${className}`}>
      <motion.div
        key={letter ?? "hidden"}
        initial={letter ? { rotateY: 180, scale: 0.8 } : false}
        animate={{ rotateY: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 15, delay }}
        className={`grid h-full w-full place-items-center font-black ${className} ${
          letter ? (tone === "hot" ? "tile-hot" : "tile-cool") : "tile text-white/30"
        } ${pulse ? "ring-4 ring-sun/70" : ""}`}
        data-testid={tone === "hot" ? "first-letter" : "last-letter"}
      >
        {letter ?? "?"}
      </motion.div>
    </div>
  );
}
