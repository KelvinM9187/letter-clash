"use client";
import type { RoomView } from "@/lib/game/types";
import { useServerNow } from "@/lib/client/clock";
import { BigCountdown } from "@/components/game/BigCountdown";
import { Scoreboard } from "@/components/game/Scoreboard";

export function CountdownScreen({ view }: { view: RoomView }) {
  const now = useServerNow(50);
  const { room, me } = view;
  return (
    <div className="flex flex-col gap-6">
      <Scoreboard room={room} meSeat={me?.seat ?? null} />
      <div className="flex flex-1 flex-col items-center justify-center pt-6">
        <BigCountdown endsAt={room.phaseEndsAt} now={now} label={`Round ${room.round?.number ?? 1}`} />
        <p className="mt-4 text-center text-white/55">
          Get ready to pick your secret <b className={me?.seat === 0 ? "text-grape-light" : "text-cyan"}>{me?.seat === 0 ? "FIRST" : "LAST"}</b> letter
        </p>
      </div>
    </div>
  );
}
