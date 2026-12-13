import "server-only";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";

/**
 * Anonymous player sessions.
 *
 * Each player gets a random id + secret token when they create or join a
 * room. Only the SHA-256 hash of the token is stored (server-side, inside
 * the private game row). The browser keeps the token in localStorage, so a
 * refresh or reconnect resumes the same seat. No account required.
 */
export function newSession() {
  const id = randomUUID();
  const token = randomBytes(24).toString("base64url");
  return { id, token, tokenHash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function tokenMatches(token: string | null | undefined, hash: string): boolean {
  if (!token) return false;
  const a = Buffer.from(hashToken(token), "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // no 0/O/1/I/L confusion

/** e.g. LC-7KQ2M — 31^5 ≈ 28.6M combinations, uniqueness checked on insert. */
export function newRoomCode(): string {
  const bytes = randomBytes(5);
  let s = "";
  for (const b of bytes) s += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return `LC-${s}`;
}

export function normalizeRoomCode(raw: string): string | null {
  const s = decodeURIComponent(raw).toUpperCase().replace(/[^A-Z0-9]/g, "");
  const body = s.startsWith("LC") && s.length === 7 ? s.slice(2) : s;
  if (!/^[A-Z0-9]{5}$/.test(body)) return null;
  return `LC-${body}`;
}
