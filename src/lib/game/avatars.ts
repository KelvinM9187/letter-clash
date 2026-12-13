export interface AvatarDef {
  id: string;
  emoji: string;
  /** Tailwind-free CSS gradient so it works anywhere. */
  gradient: string;
}

export const AVATARS: AvatarDef[] = [
  { id: "fox", emoji: "🦊", gradient: "linear-gradient(135deg,#ff9a4d,#ff4d6d)" },
  { id: "panda", emoji: "🐼", gradient: "linear-gradient(135deg,#a1a6ff,#6a5cff)" },
  { id: "tiger", emoji: "🐯", gradient: "linear-gradient(135deg,#ffd24d,#ff8a3d)" },
  { id: "unicorn", emoji: "🦄", gradient: "linear-gradient(135deg,#ff8ae2,#9b6bff)" },
  { id: "frog", emoji: "🐸", gradient: "linear-gradient(135deg,#6ef0a0,#1fb6a5)" },
  { id: "octopus", emoji: "🐙", gradient: "linear-gradient(135deg,#ff7eb3,#c03fff)" },
  { id: "lion", emoji: "🦁", gradient: "linear-gradient(135deg,#ffcf6b,#f5793b)" },
  { id: "penguin", emoji: "🐧", gradient: "linear-gradient(135deg,#5ee7ff,#3b82f6)" },
  { id: "koala", emoji: "🐨", gradient: "linear-gradient(135deg,#c3cfe2,#7f8cff)" },
  { id: "dragon", emoji: "🐲", gradient: "linear-gradient(135deg,#4ade80,#0ea5e9)" },
  { id: "robot", emoji: "🤖", gradient: "linear-gradient(135deg,#22d3ee,#6366f1)" },
  { id: "alien", emoji: "👾", gradient: "linear-gradient(135deg,#a855f7,#ec4899)" },
];

export const DEFAULT_AVATAR = AVATARS[0].id;

export function getAvatar(id: string | null | undefined): AvatarDef {
  return AVATARS.find((a) => a.id === id) ?? AVATARS[0];
}

export function isAvatarId(id: unknown): id is string {
  return typeof id === "string" && AVATARS.some((a) => a.id === id);
}
