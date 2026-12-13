"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { MAX_NAME_LENGTH } from "@/lib/game/config";
import { randomName, type Profile } from "@/lib/client/profile";
import { Avatar } from "@/components/ui/Avatar";
import { DiceIcon } from "@/components/ui/Icons";
import { AvatarPicker } from "./AvatarPicker";

export function ProfileEditor({ profile, onChange }: { profile: Profile; onChange: (p: Profile) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="glass rounded-3xl p-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="relative rounded-full"
          aria-label="Choose avatar"
          data-testid="avatar-button"
        >
          <Avatar avatar={profile.avatar} size={60} ring="p1" />
          <span className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full border-2 border-ink-900 bg-white text-[11px] text-ink-900">
            ✎
          </span>
        </button>
        <div className="min-w-0 flex-1">
          <label htmlFor="nickname" className="text-[11px] font-bold uppercase tracking-widest text-white/45">
            Your nickname
          </label>
          <div className="mt-1 flex items-center gap-2">
            <input
              id="nickname"
              data-testid="nickname"
              value={profile.name}
              maxLength={MAX_NAME_LENGTH}
              onChange={(e) => onChange({ ...profile, name: e.target.value })}
              className="h-11 w-full min-w-0 rounded-xl border border-white/10 bg-ink-900/60 px-3 text-lg font-bold outline-none transition focus:border-grape focus:ring-2 focus:ring-grape/40"
              placeholder="Nickname"
              autoComplete="off"
            />
            <motion.button
              type="button"
              whileTap={{ rotate: 180, scale: 0.9 }}
              onClick={() => onChange({ ...profile, name: randomName() })}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10 text-white/80 hover:bg-white/15"
              aria-label="Random nickname"
            >
              <DiceIcon />
            </motion.button>
          </div>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="pt-4">
              <AvatarPicker
                value={profile.avatar}
                onChange={(avatar) => {
                  onChange({ ...profile, avatar });
                  setOpen(false);
                }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
