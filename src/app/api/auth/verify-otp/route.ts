import { NextResponse } from "next/server";

import { startUserSession } from "@/lib/auth";
import {
  clearOtpVerificationFailures,
  consumeOtp,
  createUser,
  findUserByEmail,
  getOtpVerificationThrottle,
  registerOtpVerificationFailure,
} from "@/lib/storage";
import type { AuthMode } from "@/lib/types";
import { normaliseEmail } from "@/lib/utils";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      code?: string;
      mode?: AuthMode;
    };
    const email = normaliseEmail(body.email ?? "");
    const code = body.code?.trim() ?? "";
    const mode = body.mode === "signup" ? "signup" : "login";

    if (!email || !code) {
      return NextResponse.json({ error: "Email and OTP code are required." }, { status: 400 });
    }

    const throttle = await getOtpVerificationThrottle(email);

    if (!throttle.allowed) {
      const retryIn = Math.max(1, throttle.retryAfterSeconds);
      return NextResponse.json(
        { error: `Too many incorrect attempts. Try again in ${retryIn}s.`, retryAfterSeconds: retryIn },
        { status: 429 },
      );
    }

    const otp = await consumeOtp({
      email,
      code,
      purpose: mode,
    });

    if (!otp) {
      const failureState = await registerOtpVerificationFailure(email);

      if (failureState.blocked) {
        return NextResponse.json(
          {
            error: `Too many incorrect attempts. Try again in ${Math.max(1, failureState.retryAfterSeconds)}s.`,
            retryAfterSeconds: failureState.retryAfterSeconds,
          },
          { status: 429 },
        );
      }

      return NextResponse.json(
        {
          error:
            failureState.attemptsRemaining > 0
              ? `That OTP is invalid or expired. ${failureState.attemptsRemaining} attempt${failureState.attemptsRemaining === 1 ? "" : "s"} left before a temporary lock.`
              : "That OTP is invalid or expired. Please request a fresh one.",
        },
        { status: 400 },
      );
    }

    await clearOtpVerificationFailures(email);

    let user = await findUserByEmail(email);

    if (mode === "signup") {
      if (user) {
        return NextResponse.json(
          { error: "That email already belongs to an MDB account. Try logging in." },
          { status: 409 },
        );
      }

      user = await createUser({
        email,
        name: email.split("@")[0] || "MDB User",
      });
    }

    if (!user) {
      return NextResponse.json(
        { error: "MDB could not find your account. Please sign up first." },
        { status: 404 },
      );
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
    console.error("[MDB OTP verify]", error);
    return NextResponse.json({ error: "MDB could not verify that OTP." }, { status: 500 });
  }
}
