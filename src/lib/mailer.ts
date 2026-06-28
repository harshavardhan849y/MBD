import nodemailer from "nodemailer";

import type { AuthMode } from "@/lib/types";

export async function deliverOtp(input: { email: string; code: string; purpose: AuthMode }) {
  const {
    SMTP_HOST,
    SMTP_PORT,
    SMTP_USER,
    SMTP_PASS,
    SMTP_FROM,
    SMTP_SECURE,
    RESEND_API_KEY,
    RESEND_FROM,
  } = process.env;

  if (SMTP_HOST && SMTP_PORT && SMTP_USER && SMTP_PASS && SMTP_FROM) {
    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT),
      secure: SMTP_SECURE === "true" || Number(SMTP_PORT) === 465,
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: SMTP_FROM,
      to: input.email,
      subject: input.purpose === "signup" ? "Your MDB sign-up code" : "Your MDB login code",
      text: `Your MDB one-time passcode is ${input.code}. It expires in 10 minutes.`,
      html: `
        <div style="font-family: Aptos, Segoe UI, sans-serif; padding: 24px; color: #1f2a44;">
          <h2 style="margin: 0 0 12px;">MDB verification</h2>
          <p style="margin: 0 0 20px;">Use this one-time code to ${
            input.purpose === "signup" ? "finish creating" : "access"
          } your MDB account.</p>
          <div style="font-size: 32px; letter-spacing: 8px; font-weight: 700; margin: 0 0 20px;">
            ${input.code}
          </div>
          <p style="margin: 0;">This code expires in 10 minutes.</p>
        </div>
      `,
    });

    return { delivery: "smtp" as const };
  }

  if (RESEND_API_KEY && RESEND_FROM) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: RESEND_FROM,
        to: [input.email],
        subject: input.purpose === "signup" ? "Your MDB sign-up code" : "Your MDB login code",
        text: `Your MDB one-time passcode is ${input.code}. It expires in 10 minutes.`,
        html: `
          <div style="font-family: Aptos, Segoe UI, sans-serif; padding: 24px; color: #1f2a44;">
            <h2 style="margin: 0 0 12px;">MDB verification</h2>
            <p style="margin: 0 0 20px;">Use this one-time code to ${
              input.purpose === "signup" ? "finish creating" : "access"
            } your MDB account.</p>
            <div style="font-size: 32px; letter-spacing: 8px; font-weight: 700; margin: 0 0 20px;">
              ${input.code}
            </div>
            <p style="margin: 0;">This code expires in 10 minutes.</p>
          </div>
        `,
      }),
    });

    if (!response.ok) {
      const details = await response.text();
      throw new Error(`Resend could not deliver the OTP. ${details}`.trim());
    }

    return { delivery: "resend" as const };
  }

  throw new Error("OTP delivery is not configured. Add SMTP or Resend credentials first.");
}
