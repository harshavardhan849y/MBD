import { NextResponse } from "next/server";

import { createGuestUser } from "@/lib/storage";

export async function POST() {
  try {
    const guest = await createGuestUser();

    if (!guest) {
      throw new Error("MDB could not create a guest account.");
    }

    // Session creation is handled by Supabase-based flow; guest mode returns a temporary user object.

    return NextResponse.json({
      ok: true,
      user: {
        id: guest.id,
        name: guest.name,
        email: guest.email,
      },
    });
  } catch (error) {
    console.error("[MDB guest]", error);
    return NextResponse.json({ error: "Guest mode is unavailable right now." }, { status: 500 });
  }
}
