"use client";
import { AVATARS, DEFAULT_AVATAR, isAvatarId } from "@/lib/game/avatars";

export interface Profile {
  name: string;
  avatar: string;
}

export interface RoomSession {
  playerId: string;
  token: string;
}

const PROFILE_KEY = "lc:profile";
const sessionKey = (code: string) => `lc:session:${code}`;

const ADJ = ["Swift", "Clever", "Sneaky", "Lucky", "Brave", "Witty", "Rapid", "Cosmic", "Mighty", "Sly", "Zippy", "Bold"];
const NOUN = ["Fox", "Panda", "Tiger", "Owl", "Comet", "Wizard", "Ninja", "Falcon", "Otter", "Rocket", "Shark", "Lynx"];

export function randomName(): string {
  const a = ADJ[Math.floor(Math.random() * ADJ.length)];
  const n = NOUN[Math.floor(Math.random() * NOUN.length)];
  return `${a}${n}${Math.floor(Math.random() * 90 + 10)}`;
}

export function randomAvatar(): string {
  return AVATARS[Math.floor(Math.random() * AVATARS.length)].id;
}

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (typeof p?.name === "string") return { name: p.name, avatar: isAvatarId(p.avatar) ? p.avatar : DEFAULT_AVATAR };
    }
  } catch {}
  const p = { name: randomName(), avatar: randomAvatar() };
  saveProfile(p);
  return p;
}

export function saveProfile(p: Profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
  } catch {}
}

export function loadSession(code: string): RoomSession | null {
  try {
    const raw = localStorage.getItem(sessionKey(code));
    const s = raw ? JSON.parse(raw) : null;
    return s && typeof s.playerId === "string" && typeof s.token === "string" ? s : null;
  } catch {
    return null;
  }
}

export function saveSession(code: string, s: RoomSession) {
  try {
    localStorage.setItem(sessionKey(code), JSON.stringify(s));
  } catch {}
}

export function clearSession(code: string) {
  try {
    localStorage.removeItem(sessionKey(code));
  } catch {}
}
