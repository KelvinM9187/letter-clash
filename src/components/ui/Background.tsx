const LETTERS = [
  { l: "A", x: "8%", y: "14%", r: "-12deg", d: "0s", s: 54 },
  { l: "Z", x: "86%", y: "10%", r: "14deg", d: "1.2s", s: 46 },
  { l: "Q", x: "78%", y: "72%", r: "-8deg", d: "2.1s", s: 60 },
  { l: "W", x: "12%", y: "78%", r: "10deg", d: "0.6s", s: 42 },
  { l: "K", x: "50%", y: "90%", r: "-4deg", d: "3s", s: 36 },
  { l: "E", x: "92%", y: "44%", r: "6deg", d: "1.7s", s: 34 },
  { l: "R", x: "3%", y: "46%", r: "-16deg", d: "2.6s", s: 38 },
];

/** Ambient animated backdrop: gradient blobs, grid and drifting letter tiles. */
export function Background() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#1d1650_0%,#0b0a24_45%,#060616_100%)]" />
      <div className="blob absolute -left-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-[#7c3aed] opacity-30 blur-[120px]" />
      <div
        className="blob absolute -right-24 top-1/3 h-[24rem] w-[24rem] rounded-full bg-[#2563eb] opacity-25 blur-[120px]"
        style={{ animationDelay: "-6s" }}
      />
      <div
        className="blob absolute -bottom-40 left-1/4 h-[26rem] w-[26rem] rounded-full bg-[#06b6d4] opacity-[0.18] blur-[120px]"
        style={{ animationDelay: "-12s" }}
      />
      <div
        className="absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.5) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
          maskImage: "radial-gradient(ellipse at center, black 20%, transparent 75%)",
          WebkitMaskImage: "radial-gradient(ellipse at center, black 20%, transparent 75%)",
        }}
      />
      {LETTERS.map((t) => (
        <div
          key={t.l}
          className="absolute grid animate-float place-items-center rounded-xl border border-white/10 bg-white/[0.04] font-black text-white/15"
          style={
            {
              left: t.x,
              top: t.y,
              width: t.s,
              height: t.s,
              fontSize: t.s * 0.5,
              animationDelay: t.d,
              "--r": t.r,
            } as React.CSSProperties
          }
        >
          {t.l}
        </div>
      ))}
    </div>
  );
}
