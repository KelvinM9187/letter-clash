"use client";
import { motion } from "framer-motion";
import { useState } from "react";
import { TARGET_SCORE_OPTIONS } from "@/lib/game/config";
import type { RoomView } from "@/lib/game/types";
import { Button } from "@/components/ui/Button";
import { CheckIcon, CopyIcon, ShareIcon, WhatsAppIcon } from "@/components/ui/Icons";
import { useToast } from "@/components/ui/Toast";
import { PlayerCard, WaitingDots } from "@/components/game/PlayerCard";

interface Props {
  view: RoomView;
  act: (a: Record<string, unknown>) => Promise<unknown>;
}

export function inviteLink(code: string) {
  return `${window.location.origin}/room/${code}`;
}

function inviteText(code: string) {
  return `⚔️ I challenge you to a LETTER CLASH word duel! Room ${code}\nTap to join: ${inviteLink(code)}`;
}

export function LobbyScreen({ view, act }: Props) {
  const { room, me } = view;
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const mine = me ? room.seats[me.seat] : null;
  const opponent = me ? room.seats[me.seat === 0 ? 1 : 0] : null;
  const isHost = room.hostId === me?.id;
  const bothHere = !!room.seats[0] && !!room.seats[1];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      toast("Room code copied!", "success");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast(room.code);
    }
  };

  const share = async () => {
    const url = inviteLink(room.code);
    if (navigator.share) {
      try {
        await navigator.share({ title: "Letter Clash", text: inviteText(room.code).split("\n")[0], url });
        return;
      } catch {
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast("Invite link copied!", "success");
    } catch {
      toast(url);
    }
  };

  const whatsapp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(inviteText(room.code))}`, "_blank", "noopener");
  };

  const toggleReady = async () => {
    setBusy(true);
    try {
      await act({ type: "ready", ready: !mine?.ready });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not update", "error");
    } finally {
      setBusy(false);
    }
  };

  const setTarget = async (t: number) => {
    try {
      await act({ type: "config", targetScore: t });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not update", "error");
    }
  };

  return (
    <div className="flex flex-col gap-5 pb-36 md:pb-10">
      {/* Room code card */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass relative overflow-hidden rounded-3xl p-5"
      >
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-grape/30 blur-3xl" />
        <div className="relative flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
          <div className="text-center sm:text-left">
            <div className="text-[11px] font-black uppercase tracking-[0.3em] text-white/45">Room code</div>
            <div className="mt-1 text-4xl font-black tracking-[0.12em] sm:text-5xl" data-testid="room-code">
              {room.code}
            </div>
          </div>
          <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto">
            <Button variant="secondary" size="md" onClick={copy} icon={copied ? <CheckIcon /> : <CopyIcon />} className="px-2! sm:px-4!" data-testid="copy-code">
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button variant="secondary" size="md" onClick={share} icon={<ShareIcon />} className="px-2! sm:px-4!">
              Share
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={whatsapp}
              icon={<WhatsAppIcon />}
              aria-label="Invite on WhatsApp"
              className="border-[#25D366]/50! bg-[#25D366]/90! px-2! text-white shadow-[0_8px_30px_-8px_rgba(37,211,102,0.8)] hover:bg-[#25D366]! sm:px-4!"
            >
              <span className="sm:hidden">Invite</span>
              <span className="hidden sm:inline">WhatsApp</span>
            </Button>
          </div>
        </div>
      </motion.section>

      {/* Player slots */}
      <section className="relative grid grid-cols-1 items-stretch gap-3 md:grid-cols-[1fr_auto_1fr] md:gap-4">
        <PlayerCard player={room.seats[0]} seat={0} isMe={me?.seat === 0} />
        <div className="relative z-10 -my-6 flex items-center justify-center md:my-0">
          <motion.div
            animate={bothHere ? { scale: [1, 1.12, 1], rotate: [0, -4, 4, 0] } : {}}
            transition={{ duration: 1.6, repeat: Infinity }}
            className="grid h-14 w-14 place-items-center rounded-2xl border border-white/20 bg-[linear-gradient(135deg,#8b5cf6,#22d3ee)] text-lg font-black italic shadow-[0_0_40px_-4px_rgba(139,92,246,0.9)] md:h-16 md:w-16 md:text-xl"
          >
            VS
          </motion.div>
        </div>
        <PlayerCard player={room.seats[1]} seat={1} isMe={me?.seat === 1} />
      </section>

      {/* Settings */}
      <section className="glass flex flex-col items-center justify-between gap-3 rounded-3xl p-4 sm:flex-row">
        <div>
          <div className="text-sm font-bold">First to win</div>
          <div className="text-xs text-white/45">{isHost ? "You're the host — pick the match length" : "Chosen by the host"}</div>
        </div>
        <div className="flex gap-1.5 rounded-2xl bg-ink-900/70 p-1" role="radiogroup" aria-label="Winning score">
          {TARGET_SCORE_OPTIONS.map((t) => (
            <button
              key={t}
              role="radio"
              aria-checked={room.targetScore === t}
              disabled={!isHost}
              onClick={() => setTarget(t)}
              className={`h-10 min-w-12 rounded-xl px-3 text-sm font-black transition ${
                room.targetScore === t ? "btn-primary-bg text-white shadow-lg" : "text-white/50 enabled:hover:text-white"
              } disabled:cursor-default`}
            >
              {t} pts
            </button>
          ))}
        </div>
      </section>

      {/* Ready bar — sticky on mobile */}
      <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-ink-950 via-ink-950/95 to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-8 md:static md:bg-none md:p-0">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-2">
          <div className="h-5 text-center text-sm font-semibold text-white/55" data-testid="lobby-status">
            {!opponent ? (
              <>
                Waiting for an opponent to join
                <WaitingDots />
              </>
            ) : mine?.ready && opponent.ready ? (
              <span className="text-mint">Both ready — starting!</span>
            ) : mine?.ready ? (
              <>
                Waiting for {opponent.name} to get ready
                <WaitingDots />
              </>
            ) : opponent.ready ? (
              <span className="text-mint">{opponent.name} is ready — are you?</span>
            ) : (
              "Press READY when you're set"
            )}
          </div>
          <Button
            size="xl"
            variant={mine?.ready ? "secondary" : "success"}
            className="w-full max-w-md"
            onClick={toggleReady}
            loading={busy}
            disabled={!opponent}
            data-testid="ready-button"
          >
            {mine?.ready ? "Cancel ready" : "I'm ready!"}
          </Button>
        </div>
      </div>
    </div>
  );
}
