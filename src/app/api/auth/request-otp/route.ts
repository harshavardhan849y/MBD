import { NextResponse } from "next/server";

import { deliverOtp } from "@/lib/mailer";
import { findUserByEmail, getOtpRequestThrottle, registerOtpRequestAttempt, storeOtpRequest } from "@/lib/storage";
import type { AuthMode } from "@/lib/types";
import { normaliseEmail } from "@/lib/utils";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string; mode?: AuthMode };
    const email = normaliseEmail(body.email ?? "");
    const mode = body.mode === "signup" ? "signup" : "login";

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    const existingUser = await findUserByEmail(email);

    if (mode === "login" && !existingUser) {
      return NextResponse.json(
        { error: "No MDB account exists for that email yet. Try sign up first or use guest mode." },
        { status: 404 },
      );
    }

    if (mode === "signup" && existingUser) {
      return NextResponse.json(
        { error: "An MDB account already exists for that email. Please log in instead." },
        { status: 409 },
      );
    }

    const throttle = await getOtpRequestThrottle(email);

    if (!throttle.allowed) {
      const retryIn = Math.max(1, throttle.retryAfterSeconds);
      const errorMessage =
        throttle.reason === "cooldown"
          ? `Please wait ${retryIn}s before requesting another code.`
          : `Too many code requests. Try again in ${retryIn}s.`;

      return NextResponse.json({ error: errorMessage, retryAfterSeconds: retryIn }, { status: 429 });
    }

    const otp = await storeOtpRequest({
      email,
      purpose: mode,
    });

    const delivery = await deliverOtp({
      email,
      code: otp.code,
      purpose: mode,
    });

    await registerOtpRequestAttempt(email);

    return NextResponse.json({
      message: `Code sent to ${email}. Check your inbox.`,
      delivery: delivery.delivery,
      expiresAt: otp.expiresAt,
    });
  } catch (error) {
    console.error("[MDB OTP request]", error);
    const message = error instanceof Error ? error.message : "MDB could not send that OTP right now.";
    const status = message.includes("not configured") ? 503 : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
