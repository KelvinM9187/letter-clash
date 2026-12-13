"use client";
import { motion } from "framer-motion";
import { AVATARS } from "@/lib/game/avatars";
import { Avatar } from "@/components/ui/Avatar";

export function AvatarPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <div className="grid grid-cols-6 gap-2.5">
      {AVATARS.map((a) => (
        <motion.button
          key={a.id}
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={() => onChange(a.id)}
          aria-label={`Avatar ${a.id}`}
          aria-pressed={value === a.id}
          className={`grid place-items-center rounded-2xl p-1 transition ${value === a.id ? "bg-white/15 ring-2 ring-grape" : "hover:bg-white/5"}`}
        >
          <Avatar avatar={a.id} size={44} ring="none" />
        </motion.button>
      ))}
    </div>
  );
}
