import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/session";
import { isChatCategory, isChatMode } from "@/lib/mdb";
import { deleteChatForUser, updateChatPreferences } from "@/lib/storage";
import type { ChatCategory, ChatMode } from "@/lib/types";

interface ChatRouteProps {
  params: Promise<{ chatId: string }>;
}

export async function PATCH(request: Request, { params }: ChatRouteProps) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    }

    const { chatId } = await params;
    const body = (await request.json()) as { mode?: ChatMode; category?: ChatCategory; title?: string };

    const chat = await updateChatPreferences({
      chatId,
      userId: user.id,
      mode: isChatMode(body.mode) ? body.mode : undefined,
      category: isChatCategory(body.category) ? body.category : undefined,
      title: typeof body.title === "string" && body.title.trim() ? body.title.trim() : undefined,
    });

    if (!chat) {
      return NextResponse.json({ error: "That chat could not be found." }, { status: 404 });
    }

    return NextResponse.json({ chat });
  } catch (error) {
    console.error("[MDB update chat preferences]", error);
    return NextResponse.json({ error: "MDB could not update that chat." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: ChatRouteProps) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    }

    const { chatId } = await params;
    await deleteChatForUser(chatId, user.id);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[MDB delete chat]", error);
    return NextResponse.json({ error: "MDB could not delete that chat." }, { status: 500 });
  }
}
