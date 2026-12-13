"use client";
import { useEffect, useState } from "react";

/**
 * Server clock estimate. Every API response carries `serverNow`; we keep the
 * offset measured on the fastest recent round trip (NTP-style). All countdowns
 * render against this clock so both players see the same numbers.
 */
let offset = 0;
let bestRtt = Infinity;
let bestAt = 0;

export function recordServerTime(serverNow: number, sentAt: number, receivedAt: number) {
  const rtt = receivedAt - sentAt;
  const stale = receivedAt - bestAt > 30_000;
  if (rtt <= bestRtt || stale) {
    bestRtt = rtt;
    bestAt = receivedAt;
    offset = serverNow - (sentAt + receivedAt) / 2;
  }
}

export function serverNow(): number {
  return Date.now() + offset;
}

/** Local `Date.now()` value corresponding to a server timestamp. */
export function toLocalTime(serverTs: number): number {
  return serverTs - offset;
}

/** Re-render on an interval and return the current server time. */
export function useServerNow(intervalMs = 100): number {
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    const id = setInterval(() => setNow(serverNow()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function secondsLeft(endsAt: number | null | undefined, now: number): number {
  if (!endsAt) return 0;
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}
