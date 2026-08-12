import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/session";
import { getChatsForUser } from "@/lib/storage";

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    }

    const chats = await getChatsForUser(user.id);
    return NextResponse.json({ chats });
  } catch (error) {
    console.error("[MDB chats]", error);
    return NextResponse.json({ error: "MDB could not load your chats." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as { action?: string };

    if (body.action !== "export") {
      return NextResponse.json({ error: "Unsupported chat action." }, { status: 400 });
    }

    const chats = await getChatsForUser(user.id);
    const payload = {
      exportedAt: new Date().toISOString(),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        aiName: user.aiName,
      },
      chats,
    };

    return new Response(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="mdb-chats-${user.id}.json"`,
      },
    });
  } catch (error) {
    console.error("[MDB export chats]", error);
    return NextResponse.json({ error: "MDB could not export your chats." }, { status: 500 });
  }
}
