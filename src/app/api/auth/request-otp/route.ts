import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { normaliseEmail } from "@/lib/utils";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = normaliseEmail(body.email ?? "");
    const mode = body.mode === "signup" ? "signup" : "login";

    if (!email) {
      return NextResponse.json({ error: "Email is required." }, { status: 400 });
    }

    const supabase = await createClient();

    // Supabase handles the email dispatch and rate limits internally.
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: mode === "signup",
        // Force Supabase to append the secure ?code= parameter to this exact URL
        emailRedirectTo: "http://localhost:3000/auth/callback",
      },
    });

    if (error) {
      console.error("[OTP Request Error]:", error.message);
      // Masking specific user enumeration errors is handled by Supabase settings, 
      // but we pass the status through.
      return NextResponse.json({ error: error.message }, { status: error.status || 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[OTP Request Exception]:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}