"use client";
import { CloseIcon } from "@/components/ui/Icons";
import { Logo } from "@/components/ui/Logo";

export function RoomHeader({ title, onLeave, right }: { title: string; onLeave?: () => void; right?: React.ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-3 py-3">
      <div className="flex items-center gap-3">
        <Logo size="sm" />
        <div className="whitespace-nowrap text-xs font-black uppercase tracking-[0.2em] text-white/70 sm:text-sm sm:tracking-[0.25em]">{title}</div>
      </div>
      <div className="flex items-center gap-2">
        {right}
        {onLeave && (
          <button
            onClick={onLeave}
            className="grid h-10 w-10 place-items-center rounded-xl bg-white/5 text-white/60 transition hover:bg-rose-500/20 hover:text-rose-200"
            aria-label="Leave room"
            data-testid="leave-button"
          >
            <CloseIcon />
          </button>
        )}
      </div>
    </header>
  );
}
