"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { RoomView } from "@/lib/game/types";
import { loadProfile, saveProfile, type Profile } from "@/lib/client/profile";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { ProfileEditor } from "@/components/game/ProfileEditor";

/** Shown when someone opens an invite link without a seat in the room. */
export function JoinGate({ view, onJoin }: { view: RoomView; onJoin: (name: string, avatar: string) => Promise<void> }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setProfile(loadProfile()), []);

  const { room } = view;
  const host = room.seats[0];
  const full = !!room.seats[0] && !!room.seats[1];

  const join = async () => {
    if (!profile) return;
    setBusy(true);
    setError(null);
    saveProfile(profile);
    try {
      await onJoin(profile.name, profile.avatar);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not join.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col gap-5 pt-4">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass flex flex-col items-center gap-3 rounded-3xl p-6 text-center">
        {host && <Avatar avatar={host.avatar} size={84} ring="p1" />}
        <div className="text-xs font-black uppercase tracking-[0.3em] text-white/45">Room {room.code}</div>
        <h1 className="text-2xl font-black" data-testid="join-title">
          {full ? "This room is full" : host ? `${host.name} challenged you!` : "Join the game"}
        </h1>
        <p className="text-sm text-white/55">
          {full ? "Both seats are taken. Start your own game instead." : "Pick a nickname and avatar, then jump into the lobby."}
        </p>
      </motion.div>
      {!full && profile && <ProfileEditor profile={profile} onChange={setProfile} />}
      {error && (
        <p className="text-center text-sm font-semibold text-rose-300" role="alert" data-testid="join-error">
          {error}
        </p>
      )}
      {full ? (
        <Link href="/" className="contents">
          <Button size="xl">Create a new game</Button>
        </Link>
      ) : (
        <Button size="xl" onClick={join} loading={busy} disabled={!profile?.name.trim()} data-testid="join-room">
          Join game
        </Button>
      )}
    </div>
  );
}
