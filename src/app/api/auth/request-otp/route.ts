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

    const origin = request.headers.get("origin") || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

    // Supabase handles the email dispatch and rate limits internally.
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: mode === "signup",
        // Dynamically resolve callback URL for mobile/production deployments
        emailRedirectTo: `${origin}/auth/callback`,
      },
    });

    if (error) {
      console.error("[OTP Request Error]:", error.message);
      const msg = error.message.toLowerCase();

      if (mode === "login" && (msg.includes("signups not allowed") || msg.includes("user not found") || msg.includes("not found"))) {
        return NextResponse.json(
          {
            error: "No account found with this email address. Please sign up first.",
            suggestSignup: true,
          },
          { status: 400 }
        );
      }

      if (mode === "signup" && (msg.includes("already registered") || msg.includes("already exists"))) {
        return NextResponse.json(
          {
            error: "An account with this email already exists. Please log in instead.",
            suggestLogin: true,
          },
          { status: 400 }
        );
      }

      return NextResponse.json({ error: error.message }, { status: error.status || 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[OTP Request Exception]:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}