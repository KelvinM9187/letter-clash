"use client";
import { motion } from "framer-motion";

export function Logo({ size = "lg" }: { size?: "sm" | "lg" }) {
  const big = size === "lg";
  const tile = big ? "h-16 w-16 text-4xl sm:h-20 sm:w-20 sm:text-5xl" : "h-9 w-9 text-xl";
  return (
    <div className="flex flex-col items-center">
      <div className={`relative flex items-center ${big ? "gap-3 mb-5" : "gap-1.5"}`}>
        <motion.div
          initial={{ x: -40, rotate: -30, opacity: 0 }}
          animate={{ x: 0, rotate: -10, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.1 }}
          className={`tile-hot grid place-items-center rounded-2xl font-black ${tile}`}
        >
          L
        </motion.div>
        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: [0, 1.5, 1], opacity: 1 }}
          transition={{ delay: 0.45, duration: 0.5 }}
          className={`z-10 ${big ? "text-3xl -mx-5" : "text-base -mx-2.5"}`}
        >
          ⚡
        </motion.div>
        <motion.div
          initial={{ x: 40, rotate: 30, opacity: 0 }}
          animate={{ x: 0, rotate: 10, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.1 }}
          className={`tile-cool grid place-items-center rounded-2xl font-black ${tile}`}
        >
          C
        </motion.div>
      </div>
      {big && (
        <motion.h1
          initial={{ y: 12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.25 }}
          className="text-gradient text-center text-5xl font-black leading-none tracking-tight sm:text-6xl"
        >
          LETTER CLASH
        </motion.h1>
      )}
    </div>
  );
}
