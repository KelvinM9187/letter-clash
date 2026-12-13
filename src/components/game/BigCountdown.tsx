"use client";
import { AnimatePresence, motion } from "framer-motion";

/** Huge 3-2-1 synchronized to the server clock. */
export function BigCountdown({ endsAt, now, label }: { endsAt: number | null; now: number; label?: string }) {
  const secs = endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
  const display = secs > 0 ? String(secs) : "GO!";
  return (
    <div className="flex flex-col items-center" data-testid="big-countdown">
      {label && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 text-sm font-black uppercase tracking-[0.4em] text-white/60"
        >
          {label}
        </motion.div>
      )}
      <div className="relative grid h-56 w-56 place-items-center">
        <motion.div
          key={`ring-${display}`}
          initial={{ scale: 0.6, opacity: 0.8 }}
          animate={{ scale: 1.6, opacity: 0 }}
          transition={{ duration: 0.9, ease: "easeOut" }}
          className="absolute inset-6 rounded-full border-4 border-grape"
        />
        <div className="absolute inset-10 rounded-full bg-grape/20 blur-2xl" />
        <AnimatePresence mode="popLayout">
          <motion.span
            key={display}
            initial={{ scale: 2.2, opacity: 0, rotate: -10 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 0.4, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 18 }}
            className={`text-gradient relative font-black leading-none ${display === "GO!" ? "text-7xl" : "text-[9rem]"}`}
          >
            {display}
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  );
}
