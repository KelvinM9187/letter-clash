import { getAvatar } from "@/lib/game/avatars";

interface Props {
  avatar: string;
  size?: number;
  ring?: "none" | "ready" | "p1" | "p2" | "winner" | "muted";
  className?: string;
  dim?: boolean;
}

const rings: Record<NonNullable<Props["ring"]>, string> = {
  none: "",
  ready: "ring-4 ring-mint/80 shadow-[0_0_40px_-4px_rgba(52,245,197,0.8)]",
  p1: "ring-4 ring-grape/80 shadow-[0_0_40px_-6px_rgba(139,92,246,0.9)]",
  p2: "ring-4 ring-cyan/80 shadow-[0_0_40px_-6px_rgba(34,211,238,0.9)]",
  winner: "ring-4 ring-sun shadow-[0_0_50px_-2px_rgba(252,211,77,0.9)]",
  muted: "ring-2 ring-white/15",
};

export function Avatar({ avatar, size = 64, ring = "muted", className = "", dim }: Props) {
  const a = getAvatar(avatar);
  return (
    <div
      className={`relative grid shrink-0 place-items-center rounded-full transition-all duration-300 ${rings[ring]} ${dim ? "opacity-40 grayscale" : ""} ${className}`}
      style={{ width: size, height: size, background: a.gradient }}
    >
      <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.45),transparent_55%)]" />
      <span className="relative leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]" style={{ fontSize: size * 0.52 }}>
        {a.emoji}
      </span>
    </div>
  );
}
