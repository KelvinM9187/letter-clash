import { NextResponse } from "next/server";
import { getRoom } from "@/lib/server/rooms";
import { authFrom, errorResponse, noStore } from "../../_util";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await ctx.params;
    return NextResponse.json(await getRoom(code, authFrom(req)), { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
