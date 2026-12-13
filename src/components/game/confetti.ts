"use client";
import confetti from "canvas-confetti";

const COLORS = ["#8b5cf6", "#22d3ee", "#34f5c5", "#fcd34d", "#fb7185", "#ffffff"];

export function burst() {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  confetti({ particleCount: 120, spread: 90, startVelocity: 45, origin: { y: 0.6 }, colors: COLORS, zIndex: 60 });
}

export function celebrate(durationMs = 2500) {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const end = Date.now() + durationMs;
  (function frame() {
    confetti({ particleCount: 4, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors: COLORS, zIndex: 60 });
    confetti({ particleCount: 4, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors: COLORS, zIndex: 60 });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
  burst();
}

export function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {}
}
