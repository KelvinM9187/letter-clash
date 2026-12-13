"use client";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { loadProfile, saveProfile, saveSession, type Profile } from "@/lib/client/profile";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { ProfileEditor } from "@/components/game/ProfileEditor";

function normalizeCode(input: string): string | null {
  const s = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const body = s.startsWith("LC") && s.length === 7 ? s.slice(2) : s;
  return /^[A-Z0-9]{5}$/.test(body) ? `LC-${body}` : null;
}

export function HomeScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setProfile(loadProfile()), []);

  const update = (p: Profile) => {
    setProfile(p);
    saveProfile(p);
  };

  const create = async () => {
    if (!profile) return;
    setBusy("create");
    setError(null);
    try {
      const res = await api.createRoom(profile.name, profile.avatar);
      saveSession(res.code, { playerId: res.playerId, token: res.token });
      router.push(`/room/${res.code}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create a room.");
      setBusy(null);
    }
  };

  const join = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!profile) return;
    const normalized = normalizeCode(code);
    if (!normalized) {
      setError("Room codes look like LC-7KQ2M.");
      return;
    }
    setBusy("join");
    setError(null);
    try {
      const res = await api.joinRoom(normalized, profile.name, profile.avatar, null);
      saveSession(res.code, { playerId: res.playerId, token: res.token });
      router.push(`/room/${res.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join.");
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">
      <div className="flex flex-col items-center">
        <Logo />
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="mt-3 text-center text-base font-semibold text-white/65 sm:text-lg"
        >
          Think Fast. Find the Word. <span className="text-white">Beat Your Opponent.</span>
        </motion.p>
      </div>

      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
        {profile ? <ProfileEditor profile={profile} onChange={update} /> : <div className="glass h-[92px] rounded-3xl" />}
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45 }}
        className="flex flex-col gap-3"
      >
        <Button size="xl" onClick={create} loading={busy === "create"} disabled={!profile?.name.trim()} data-testid="create-game">
          ⚔️ Create game
        </Button>

        <AnimatePresence initial={false} mode="wait">
          {joining ? (
            <motion.form
              key="join-form"
              onSubmit={join}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="flex gap-2 overflow-hidden"
            >
              <div className="relative flex-1">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl font-black text-white/40">LC-</span>
                <input
                  autoFocus
                  value={code.replace(/^LC-?/i, "")}
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 8))}
                  placeholder="7KQ2M"
                  aria-label="Room code"
                  data-testid="join-code"
                  autoCapitalize="characters"
                  autoComplete="off"
                  className="h-16 w-full rounded-2xl border-2 border-white/10 bg-ink-900/70 pl-14 pr-3 text-2xl font-black uppercase tracking-[0.2em] outline-none placeholder:text-white/20 focus:border-cyan"
                />
              </div>
              <Button type="submit" size="xl" variant="success" loading={busy === "join"} className="px-6!" data-testid="join-submit">
                Join
              </Button>
            </motion.form>
          ) : (
            <motion.div key="join-btn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Button size="xl" variant="secondary" className="w-full" onClick={() => setJoining(true)} data-testid="join-game">
                🔑 Join game
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <p className="text-center text-sm font-semibold text-rose-300" role="alert" data-testid="home-error">
            {error}
          </p>
        )}

        <Link href="/how-to-play" className="contents">
          <Button size="lg" variant="ghost">
            How to play
          </Button>
        </Link>
      </motion.div>
    </div>
  );
}
