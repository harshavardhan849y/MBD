import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth";
import { updateUserProfile } from "@/lib/storage";

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    }

    const body = (await request.json()) as { aiName?: string; name?: string };
    const updatedUser = await updateUserProfile(user.id, {
      aiName: body.aiName,
      name: body.name,
    });

    if (!updatedUser) {
      return NextResponse.json({ error: "MDB could not update your profile." }, { status: 404 });
    }

    return NextResponse.json({ user: updatedUser });
  } catch (error) {
    console.error("[MDB profile]", error);
    return NextResponse.json({ error: "MDB could not save your profile right now." }, { status: 500 });
  }
}
