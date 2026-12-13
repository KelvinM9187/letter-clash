"use client";
import { motion } from "framer-motion";
import { ALPHABET } from "@/lib/game/config";

interface Props {
  selected: string | null;
  disabled?: boolean;
  onSelect: (letter: string) => void;
}

/** A–Z secret letter picker. */
export function LetterGrid({ selected, disabled, onSelect }: Props) {
  return (
    <div className="grid grid-cols-6 gap-2 sm:grid-cols-7 sm:gap-2.5" data-testid="letter-grid">
      {ALPHABET.map((l, i) => {
        const active = selected === l;
        return (
          <motion.button
            key={l}
            type="button"
            initial={{ opacity: 0, y: 10, scale: 0.8 }}
            animate={{ opacity: disabled && !active ? 0.3 : 1, y: 0, scale: active ? 1.08 : 1 }}
            transition={{ delay: i * 0.012, type: "spring", stiffness: 400, damping: 22 }}
            whileTap={disabled ? undefined : { scale: 0.88 }}
            disabled={disabled}
            onClick={() => onSelect(l)}
            aria-pressed={active}
            data-letter={l}
            className={`grid aspect-square place-items-center rounded-xl text-2xl font-black transition-colors sm:text-3xl ${
              active ? "tile-hot" : "tile hover:brightness-125"
            }`}
          >
            {l}
          </motion.button>
        );
      })}
    </div>
  );
}
