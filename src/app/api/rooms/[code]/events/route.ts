import { memoryBus, memoryPublic } from "@/lib/server/store/memory";
import { normalizeRoomCode } from "@/lib/server/session";
import { supabaseConfigured } from "@/lib/server/store";
import type { PublicState } from "@/lib/game/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Development realtime channel (Server-Sent Events) used only when Supabase
 * is not configured. With Supabase, browsers subscribe to Supabase Realtime.
 * Only the PUBLIC projection is ever sent here.
 */
export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const code = normalizeRoomCode((await ctx.params).code);
  if (!code || supabaseConfigured()) return new Response("Not available", { status: 404 });

  const encoder = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const send = (pub: PublicState) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(pub)}\n\n`));
        } catch {
          cleanup();
        }
      };
      const current = memoryPublic(code);
      if (current) send(current);
      const ping = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          cleanup();
        }
      }, 15000);
      memoryBus.on(`room:${code}`, send);
      cleanup = () => {
        clearInterval(ping);
        memoryBus.off(`room:${code}`, send);
      };
      req.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {}
      });
    },
    cancel() {
      cleanup();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
