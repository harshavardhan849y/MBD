import { NextResponse } from "next/server";

import { clearUserSession } from "@/lib/session";

export async function POST() {
  try {
    await clearUserSession();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[MDB logout]", error);
    return NextResponse.json({ error: "MDB could not sign you out right now." }, { status: 500 });
  }
}
