"use client";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRoom } from "@/lib/client/useRoom";
import { Button } from "@/components/ui/Button";
import { ToastProvider } from "@/components/ui/Toast";
import { BattleScreen } from "./BattleScreen";
import { CountdownScreen } from "./CountdownScreen";
import { JoinGate } from "./JoinGate";
import { LobbyScreen } from "./LobbyScreen";
import { MatchOverScreen, ResultScreen } from "./ResultScreen";
import { RoomHeader } from "./RoomHeader";
import { SelectScreen } from "./SelectScreen";

const TITLES: Record<string, string> = {
  lobby: "Lobby",
  countdown: "Get ready",
  selecting: "Secret pick",
  reveal: "Reveal",
  battle: "Word battle",
  result: "Results",
  match_over: "Match over",
};

export function RoomScreen({ code }: { code: string }) {
  return (
    <ToastProvider>
      <RoomInner code={code} />
    </ToastProvider>
  );
}

function RoomInner({ code }: { code: string }) {
  const router = useRouter();
  const { status, view, error, reconnecting, join, act, leave } = useRoom(code);

  const confirmLeave = async () => {
    const inMatch = view && !["lobby", "match_over"].includes(view.room.phase) && view.room.seats[0] && view.room.seats[1];
    if (inMatch && !window.confirm("Leave the match? Your opponent will win.")) return;
    await leave();
    router.push("/");
  };

  if (status === "loading") {
    return (
      <Shell>
        <div className="grid min-h-[60dvh] place-items-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-grape border-t-transparent" />
        </div>
      </Shell>
    );
  }

  if (status === "not_found" || status === "error" || !view) {
    return (
      <Shell>
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 pt-20 text-center">
          <div className="text-6xl">🔍</div>
          <h1 className="text-2xl font-black">{status === "not_found" ? "Room not found" : "Connection problem"}</h1>
          <p className="text-white/55" data-testid="room-error">{error ?? "This room doesn't exist or has expired."}</p>
          <Link href="/" className="w-full">
            <Button size="xl" className="w-full">
              Back home
            </Button>
          </Link>
        </div>
      </Shell>
    );
  }

  if (status === "needs_join") {
    return (
      <Shell>
        <RoomHeader title="Invitation" onLeave={() => router.push("/")} />
        <JoinGate view={view} onJoin={join} />
      </Shell>
    );
  }

  const phase = view.room.phase;
  const roundKey = `${phase === "reveal" ? "battle" : phase}-${view.room.round?.number ?? 0}`;

  return (
    <Shell>
      <RoomHeader
        title={TITLES[phase] ?? ""}
        onLeave={confirmLeave}
        right={
          phase !== "lobby" ? (
            <span className="whitespace-nowrap rounded-lg bg-white/5 px-2 py-1 text-[11px] font-bold tracking-wider text-white/45">{view.room.code}</span>
          ) : null
        }
      />
      <AnimatePresence>
        {reconnecting && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mb-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-2 text-center text-sm font-semibold text-amber-200"
          >
            Connection lost — reconnecting…
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence mode="wait">
        <motion.main
          key={roundKey}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.25 }}
        >
          {phase === "lobby" && <LobbyScreen view={view} act={act} />}
          {phase === "countdown" && <CountdownScreen view={view} />}
          {phase === "selecting" && <SelectScreen view={view} act={act} />}
          {(phase === "reveal" || phase === "battle") && <BattleScreen view={view} act={act} />}
          {phase === "result" && <ResultScreen view={view} act={act} />}
          {phase === "match_over" && (
            <MatchOverScreen
              view={view}
              act={act}
              onHome={async () => {
                await leave();
                router.push("/");
              }}
            />
          )}
        </motion.main>
      </AnimatePresence>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-3xl px-4 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] sm:px-6">{children}</div>;
}
