import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { findUserByAuthUserId, findUserByEmail, createUser, updateUserProfile } from "@/lib/storage";
import { normaliseEmail } from "@/lib/utils";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = normaliseEmail(body.email ?? "");
    const code = body.code?.trim() ?? "";

    if (!email || !code) {
      return NextResponse.json({ error: "Email and OTP code are required." }, { status: 400 });
    }

    const supabase = await createClient();

    // Verify the OTP. If successful, the server client automatically sets 
    // the secure HTTP-only session cookies via the middleware/client config.
    const { data: authData, error: authError } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: "email",
    });

    if (authError || !authData.user) {
      console.error("[OTP Verify Error]:", authError?.message);
      return NextResponse.json({ error: "Invalid or expired OTP." }, { status: 401 });
    }

    // Sync Supabase Auth User with your application's Database User profile
    let dbUser = await findUserByAuthUserId(authData.user.id);

    if (!dbUser) {
      // Fallback: Check if they existed in your DB prior to the Supabase migration
      dbUser = await findUserByEmail(email);
      
      if (dbUser) {
        // Link the old account to the new Supabase Auth ID
        await updateUserProfile(dbUser.id, { authUserId: authData.user.id });
      } else {
        // Create a new app user profile
        dbUser = await createUser({
          email,
          name: authData.user.user_metadata?.name || email.split("@")[0] || "MDB User",
          authUserId: authData.user.id,
          provider: "email",
        });
      }
    }

    if (!dbUser) {
      return NextResponse.json({ error: "Failed to sync user profile." }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      user: {
        id: dbUser.id, // Returning your App DB ID to maintain contract with frontend
        name: dbUser.name,
        email: dbUser.email,
      },
    });
  } catch (error) {
    console.error("[OTP Verify Exception]:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}