import "server-only";
import { EventEmitter } from "node:events";
import type { GameState, PublicState } from "@/lib/game/types";
import type { GameStore, StoredGame } from "./types";

/**
 * In-memory store for local development without Supabase. Realtime updates
 * are pushed to browsers over Server-Sent Events (see /api/rooms/[code]/events).
 * Works with `next dev` / `next start` on a single machine. NOT suitable for
 * serverless production (each instance would have its own memory).
 */
interface MemoryRoom {
  state: string;
  version: number;
  pub: PublicState;
  touchedAt: number;
}

interface MemoryGlobals {
  rooms: Map<string, MemoryRoom>;
  bus: EventEmitter;
}

const g = globalThis as unknown as { __letterClashMemory?: MemoryGlobals };
const mem: MemoryGlobals =
  g.__letterClashMemory ?? (g.__letterClashMemory = { rooms: new Map(), bus: new EventEmitter() });
mem.bus.setMaxListeners(1000);

function sweep() {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  for (const [code, room] of mem.rooms) if (room.touchedAt < cutoff) mem.rooms.delete(code);
}

export const memoryBus = mem.bus;

export function memoryPublic(code: string): PublicState | null {
  return mem.rooms.get(code)?.pub ?? null;
}

export const memoryStore: GameStore = {
  kind: "memory",
  async create(code: string, state: GameState, pub: PublicState) {
    sweep();
    if (mem.rooms.has(code)) return false;
    mem.rooms.set(code, { state: JSON.stringify(state), version: 1, pub, touchedAt: Date.now() });
    return true;
  },
  async load(code: string): Promise<StoredGame | null> {
    const room = mem.rooms.get(code);
    return room ? { state: JSON.parse(room.state), version: room.version } : null;
  },
  async save(code, expectedVersion, state, pub) {
    const room = mem.rooms.get(code);
    if (!room || room.version !== expectedVersion) return null;
    room.version += 1;
    room.state = JSON.stringify(state);
    room.touchedAt = Date.now();
    if (pub) {
      room.pub = { ...pub, version: room.version };
      mem.bus.emit(`room:${code}`, room.pub);
    }
    return room.version;
  },
};
