import { markPlayerAway } from "@/lib/server/rooms";
import { authFrom, readJson } from "../../../_util";

export const dynamic = "force-dynamic";

/** Called with navigator.sendBeacon when a tab is closed, so the opponent sees it at once. */
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await ctx.params;
    const body = await readJson(req);
    await markPlayerAway(code, authFrom(req, body));
  } catch {
    // best effort
  }
  return new Response(null, { status: 204 });
}
