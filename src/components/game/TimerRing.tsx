"use client";

interface Props {
  endsAt: number | null;
  durationMs: number;
  now: number;
  size?: number;
}

/** Circular countdown driven by the synchronized server clock. */
export function TimerRing({ endsAt, durationMs, now, size = 64 }: Props) {
  const remaining = endsAt ? Math.max(0, endsAt - now) : 0;
  const frac = Math.min(1, remaining / durationMs);
  const secs = Math.ceil(remaining / 1000);
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  const danger = secs <= 3;
  const color = danger ? "#fb7185" : frac < 0.5 ? "#fcd34d" : "#22d3ee";
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }} data-testid="timer">
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.1)" strokeWidth={6} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={6}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: "stroke-dashoffset 0.1s linear, stroke 0.3s", filter: `drop-shadow(0 0 6px ${color})` }}
        />
      </svg>
      <span
        className={`absolute font-black tabular-nums ${danger ? "text-rose-300" : "text-white"}`}
        style={{ fontSize: size * 0.36 }}
      >
        {secs}
      </span>
    </div>
  );
}

/** Horizontal draining bar. */
export function TimerBar({ endsAt, durationMs, now }: Omit<Props, "size">) {
  const remaining = endsAt ? Math.max(0, endsAt - now) : durationMs;
  const frac = Math.min(1, remaining / durationMs);
  const color =
    frac < 0.2 ? "from-rose-500 to-rose-400" : frac < 0.5 ? "from-amber-400 to-sun" : "from-azure via-cyan to-mint";
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
      <div
        className={`h-full rounded-full bg-gradient-to-r ${color} shadow-[0_0_14px_rgba(34,211,238,0.6)]`}
        style={{ width: `${frac * 100}%`, transition: "width 0.1s linear" }}
      />
    </div>
  );
}
