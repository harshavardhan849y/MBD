import { NextResponse } from "next/server";

import { startUserSession } from "@/lib/auth";
import { fetchSupabaseUser } from "@/lib/supabase";
import { createUser, findUserByAuthUserId, findUserByEmail, updateUserProfile } from "@/lib/storage";
import { normaliseEmail } from "@/lib/utils";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { accessToken?: string };
    const accessToken = body.accessToken?.trim() ?? "";

    if (!accessToken) {
      return NextResponse.json({ error: "Supabase access token is required." }, { status: 400 });
    }

    const supabaseUser = await fetchSupabaseUser(accessToken);
    const email = normaliseEmail(supabaseUser.email ?? "");
    const authUserId = supabaseUser.id?.trim() ?? "";

    if (!email) {
      return NextResponse.json({ error: "Supabase user email is missing." }, { status: 400 });
    }

    const provider = supabaseUser.app_metadata?.provider === "google" ? "google" : "email";
    const resolvedName =
      typeof supabaseUser.user_metadata?.full_name === "string" && supabaseUser.user_metadata.full_name.trim()
        ? supabaseUser.user_metadata.full_name.trim()
        : typeof supabaseUser.user_metadata?.name === "string" && supabaseUser.user_metadata.name.trim()
          ? supabaseUser.user_metadata.name.trim()
          : email.split("@")[0] || "MDB User";

    let user = (authUserId ? await findUserByAuthUserId(authUserId) : null) ?? (await findUserByEmail(email));

    if (!user) {
      user = await createUser({
        email,
        name: resolvedName,
        provider,
        authUserId,
      });
    } else {
      user = await updateUserProfile(user.id, {
        name: resolvedName,
        email,
        provider,
        authUserId,
      });
    }

    if (!user) {
      return NextResponse.json({ error: "MDB could not create your account." }, { status: 500 });
    }

    await startUserSession(user.id);

    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("[MDB Supabase session]", error);
    return NextResponse.json({ error: "MDB could not complete Supabase sign-in." }, { status: 500 });
  }
}
