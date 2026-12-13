import { NextResponse } from "next/server";
import { performAction, type Action } from "@/lib/server/rooms";
import { authFrom, errorResponse, noStore, readJson } from "../../../_util";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  // Authoritative receipt time, taken before any database work.
  const receivedAt = Date.now();
  try {
    const { code } = await ctx.params;
    const body = await readJson(req);
    const res = await performAction(code, authFrom(req, body), body as unknown as Action, receivedAt);
    return NextResponse.json(res, { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
