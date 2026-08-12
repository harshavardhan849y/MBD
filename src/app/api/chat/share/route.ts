import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/session";
import { shareChatForUser } from "@/lib/storage";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "Please log in to share a chat." }, { status: 401 });
    }

    const body = (await request.json()) as { chatId?: string };
    const chatId = body.chatId?.trim();

    if (!chatId) {
      return NextResponse.json({ error: "Chat ID is required." }, { status: 400 });
    }

    const shared = await shareChatForUser(chatId, user.id, user.name);

    if (!shared) {
      return NextResponse.json({ error: "That chat could not be shared." }, { status: 404 });
    }

    const origin =
      request.headers.get("x-forwarded-proto") && request.headers.get("x-forwarded-host")
        ? `${request.headers.get("x-forwarded-proto")}://${request.headers.get("x-forwarded-host")}`
        : new URL(request.url).origin;

    return NextResponse.json({
      shareId: shared.id,
      shareUrl: `${origin}/share/${shared.id}`,
    });
  } catch (error) {
    console.error("[MDB share]", error);
    return NextResponse.json({ error: "MDB could not create the share link." }, { status: 500 });
  }
}
