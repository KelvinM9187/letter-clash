import { NextResponse } from "next/server";
import { joinRoom } from "@/lib/server/rooms";
import { authFrom, errorResponse, noStore, readJson } from "../../../_util";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await ctx.params;
    const body = await readJson(req);
    return NextResponse.json(await joinRoom(code, body.name, body.avatar, authFrom(req, body)), { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
