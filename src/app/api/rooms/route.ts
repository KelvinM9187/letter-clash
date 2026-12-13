import { NextResponse } from "next/server";
import { createRoom } from "@/lib/server/rooms";
import { errorResponse, noStore, readJson } from "../_util";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await readJson(req);
    const res = await createRoom(body.name, body.avatar);
    return NextResponse.json(res, { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
