// src/components/auth-card.tsx
"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Phone, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { buildAuthRedirectPath, createBrowserSupabaseClient, getSupabaseAccessToken, isSupabaseConfigured } from "@/lib/supabase";
import type { AuthMode } from "@/lib/types";

interface AuthCardProps {
  mode: AuthMode;
  initialPrompt?: string;
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5">
      <path
        d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.7h5.5a4.7 4.7 0 0 1-2 3.1v2.6h3.2c1.9-1.7 3.1-4.2 3.1-7.4Z"
        fill="#4285F4"
      />
      <path
        d="M12 22c2.7 0 5-.9 6.7-2.4l-3.2-2.6c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.9v2.7A10 10 0 0 0 12 22Z"
        fill="#34A853"
      />
      <path
        d="M6.2 13.7a6 6 0 0 1 0-3.4V7.6H2.9a10 10 0 0 0 0 8.8l3.3-2.7Z"
        fill="#FBBC05"
      />
      <path
        d="M12 6a5.4 5.4 0 0 1 3.8 1.5l2.8-2.8A9.5 9.5 0 0 0 12 2 10 10 0 0 0 2.9 7.6l3.3 2.7C7 7.8 9.3 6 12 6Z"
        fill="#EA4335"
      />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.32c.67-.82 1.13-1.97.99-3.12-1 .04-2.17.67-2.88 1.49-.63.73-1.18 1.9-1.03 3.03 1.12.09 2.24-.58 2.92-1.4z" />
    </svg>
  );
}

async function readResponse(response: Response) {
  const payload = (await response.json().catch(() => null)) as
    | {
        error?: string;
        message?: string;
        expiresAt?: string;
        retryAfterSeconds?: number;
      }
    | null;
  return {
    ok: response.ok,
    status: response.status,
    payload,
  };
}

function getFriendlySupabaseError(message: string, isSignup?: boolean) {
  const lowered = message.toLowerCase();

  if (lowered.includes("signups not allowed") || lowered.includes("user not found") || lowered.includes("not found")) {
    return "No account found with this email. Please sign up to create a new account.";
  }

  if (lowered.includes("already registered") || lowered.includes("user already exists") || lowered.includes("already exists")) {
    return "An account with this email already exists. Please log in instead.";
  }

  if (lowered.includes("rate limit")) {
    return "Too many sign-in attempts. Please wait 60 seconds and try again.";
  }

  if (lowered.includes("invalid login credentials") || lowered.includes("token has expired") || lowered.includes("invalid token")) {
    return "That 6-digit code looks invalid or expired. Please check your email or request a new code.";
  }

  if (lowered.includes("email not confirmed")) {
    return "Your email is not confirmed yet. Use the latest code or sign-in link sent to your email.";
  }

  if (lowered.includes("signup is disabled")) {
    return "Email registration is temporarily disabled.";
  }

  return message;
}

export function AuthCard({ mode, initialPrompt }: AuthCardProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [stage, setStage] = useState<"details" | "verify">("details");
  const [email, setEmail] = useState(() => searchParams.get("email") || "");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [busyAction, setBusyAction] = useState<"request" | "verify" | "google" | null>(null);

  const isSignup = mode === "signup";
  const supabaseReady = isSupabaseConfigured();
  const trimmedPrompt = initialPrompt?.trim() ?? "";
  const nextPath = useMemo(() => {
    if (!trimmedPrompt) {
      return "/";
    }

    return `/?prompt=${encodeURIComponent(trimmedPrompt)}`;
  }, [trimmedPrompt]);

  useEffect(() => {
    if (!cooldownSeconds) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setCooldownSeconds((current) => Math.max(0, current - 1));
    }, 1000);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [cooldownSeconds]);

  async function finalizeSupabaseSession(accessToken: string, refreshToken?: string) {
    const response = await fetch("/api/auth/supabase/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessToken, refreshToken }),
    });

    const result = await readResponse(response);
    if (!result.ok) {
      throw new Error(result.payload?.error ?? "Something went wrong.");
    }
    router.push(nextPath);
    router.refresh();
  }

  function requestCode() {
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setError("Enter your email.");
      return;
    }

    setError(null);
    setMessage(null);

    setBusyAction("request");

    void (async () => {
      try {
        if (supabaseReady) {
          const supabase = createBrowserSupabaseClient();
          const { error: otpError } = await supabase.auth.signInWithOtp({
            email: trimmedEmail,
            options: {
              shouldCreateUser: isSignup,
              emailRedirectTo: `${window.location.origin}${buildAuthRedirectPath(nextPath)}`,
            },
          });

          if (otpError) {
            throw otpError;
          }

          setCooldownSeconds(60);
          setMessage(`Code sent to ${trimmedEmail}. Check your inbox.`);
          setStage("verify");
          return;
        }

        const response = await fetch("/api/auth/request-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode,
            email: trimmedEmail,
          }),
        });

        const result = await readResponse(response);

        if (!result.ok) {
          if (result.payload?.retryAfterSeconds) {
            setCooldownSeconds(result.payload.retryAfterSeconds);
          }
          throw new Error(result.payload?.error ?? "Could not send the code.");
        }

        setCooldownSeconds(60);
        setMessage(result.payload?.message ?? `Code sent to ${trimmedEmail}. Check your inbox.`);
        setStage("verify");
      } catch (requestError) {
        const nextMessage = requestError instanceof Error ? getFriendlySupabaseError(requestError.message, isSignup) : "Could not send the code.";
        setError(
          nextMessage.includes("not configured")
            ? "Auth is not configured yet. Add Supabase or SMTP credentials to enable sign-in."
            : nextMessage,
        );
      } finally {
        setBusyAction(null);
      }
    })();
  }

  function verifyCode() {
    if (!code.trim()) {
      setError("Enter the OTP.");
      return;
    }

    setError(null);
    setMessage(null);

    setBusyAction("verify");

    void (async () => {
      try {
        if (supabaseReady) {
          const supabase = createBrowserSupabaseClient();
          const {
            data: { session },
            error: verifyError,
          } = await supabase.auth.verifyOtp({
            email: email.trim(),
            token: code.trim(),
            type: "email",
          });

          if (verifyError) {
            throw verifyError;
          }

          const accessToken = getSupabaseAccessToken(session);
          const refreshToken = session?.refresh_token;

          if (!accessToken) {
            throw new Error("Supabase did not return a session after OTP verification.");
          }

          await finalizeSupabaseSession(accessToken, refreshToken);
          return;
        }

        const response = await fetch("/api/auth/verify-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode,
            email,
            code,
          }),
        });

        const result = await readResponse(response);

        if (!result.ok) {
          if (result.payload?.retryAfterSeconds) {
            setCooldownSeconds(result.payload.retryAfterSeconds);
          }
          throw new Error(result.payload?.error ?? "The code could not be verified.");
        }

        router.push(nextPath);
        router.refresh();
      } catch (verificationError) {
        setError(
          verificationError instanceof Error
            ? getFriendlySupabaseError(verificationError.message)
            : "The code could not be verified.",
        );
      } finally {
        setBusyAction(null);
      }
    })();
  }

  function handleGoogleIntent() {
    setError(null);
    setMessage(null);

    setBusyAction("google");

    void (async () => {
      try {
        if (!supabaseReady) {
          throw new Error("Supabase Google OAuth is not configured yet.");
        }

        const supabase = createBrowserSupabaseClient();
        const { error: oauthError } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: `${window.location.origin}${buildAuthRedirectPath(nextPath)}`,
          },
        });

        if (oauthError) {
          throw oauthError;
        }
      } catch (oauthFailure) {
        setError(
          oauthFailure instanceof Error
            ? getFriendlySupabaseError(oauthFailure.message)
            : "Google sign-in could not be started.",
        );
      } finally {
        setBusyAction(null);
      }
    })();
  }

  function handleUnsupportedProvider(providerName: string) {
    setMessage(null);
    setError(`${providerName} Sign-In is under maintenance and will be available soon. Please sign in with Google or Email OTP.`);
  }

  const alternateHref = isSignup
    ? `/login${trimmedPrompt ? `?prompt=${encodeURIComponent(trimmedPrompt)}` : ""}`
    : `/signup${trimmedPrompt ? `?prompt=${encodeURIComponent(trimmedPrompt)}` : ""}`;

  return (
    <div className="relative z-10 w-full max-w-[460px] min-h-[580px] sm:min-h-[620px] flex flex-col justify-between rounded-[28px] border border-[var(--border-strong)] bg-[var(--panel)] backdrop-blur-2xl p-8 sm:p-9 shadow-2xl animate-in fade-in zoom-in-95 duration-200 font-sans text-main">
      {/* Modal Header */}
      <div className="flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 text-base font-bold text-main">
          <img src="/custom-logo.png" alt="MBD AI Logo" className="h-7 w-7 rounded-full object-cover shadow-xs border border-[var(--border-strong)]" />
          <span className="tracking-wide text-sm font-bold">MBD AI</span>
        </Link>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="rounded-xl p-2 text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Title & Subtitle with High Contrast Legibility */}
      <div className="mt-6 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-main sm:text-[34px]">
          {isSignup ? "Create your account" : "Welcome back"}
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-soft font-medium">
          {trimmedPrompt
            ? "Your prompt is ready. Continue with Google or email."
            : "Continue with Google or email one-time code."}
        </p>
      </div>

      {/* Auth Provider Buttons — Standardized Alignment & Styling */}
      <div className="mt-6 space-y-2.5">
        <button
          type="button"
          onClick={handleGoogleIntent}
          disabled={busyAction !== null}
          className="flex w-full items-center justify-center gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-soft)] py-3.5 px-4 text-sm font-semibold text-main transition-all hover:bg-[var(--surface)] shadow-xs disabled:opacity-50 active:scale-[0.99]"
        >
          <GoogleMark />
          <span>{busyAction === "google" ? "Opening Google..." : "Continue with Google"}</span>
        </button>

        <button
          type="button"
          onClick={() => handleUnsupportedProvider("Apple")}
          className="flex w-full items-center justify-between rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-soft)] py-3.5 px-4 text-sm font-semibold text-main transition-all hover:bg-[var(--surface)] shadow-xs active:scale-[0.99]"
        >
          <div className="flex items-center gap-3">
            <AppleMark />
            <span>Continue with Apple</span>
          </div>
          <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/20">Coming Soon</span>
        </button>

        <button
          type="button"
          onClick={() => handleUnsupportedProvider("Phone")}
          className="flex w-full items-center justify-between rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-soft)] py-3.5 px-4 text-sm font-semibold text-main transition-all hover:bg-[var(--surface)] shadow-xs active:scale-[0.99]"
        >
          <div className="flex items-center gap-3">
            <Phone className="h-5 w-5 text-main shrink-0" />
            <span>Continue with Phone number</span>
          </div>
          <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/20">Coming Soon</span>
        </button>

        <div className="relative flex items-center justify-center py-2.5">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[var(--border)]" />
          </div>
          <span className="relative bg-[var(--panel)] px-3 text.xs font-bold uppercase tracking-wider text-soft/60">
            OR
          </span>
        </div>
      </div>

      {/* Email & OTP Input Form */}
      <div className="mt-2 space-y-3.5">
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-soft">
            Email Address
          </label>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-soft)] px-4 py-3.5 text-sm font-medium text-main outline-none focus:border-sky-400 placeholder:text-soft/50 transition-colors"
            autoComplete="email"
          />
          {stage === "details" ? (
            <p className="mt-2 text-xs text-soft/75">
              We&apos;ll send a 6-digit code to your email. Expires in 10 minutes.
            </p>
          ) : null}
        </div>

        {stage === "verify" ? (
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-soft">
              Enter 6-Digit OTP
            </label>
            <input
              inputMode="numeric"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="123456"
              className="w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-soft)] px-4 py-3.5 font-mono text-center text-lg tracking-widest text-main outline-none focus:border-sky-400"
              autoComplete="one-time-code"
            />
          </div>
        ) : null}
      </div>

      {message ? (
        <div className="mt-4 rounded-2xl bg-emerald-500/10 p-3.5 text-xs font-medium text-emerald-400 border border-emerald-500/20 leading-relaxed">
          {message}
        </div>
      ) : null}

      {error ? (
        <div className="mt-4 rounded-2xl bg-red-500/10 p-3.5 text-xs font-medium text-red-400 border border-red-500/20 leading-relaxed flex flex-col gap-2">
          <span>{error}</span>
          {error.includes("No account found") && (
            <Link
              href={`/signup${trimmedPrompt ? `?prompt=${encodeURIComponent(trimmedPrompt)}` : ""}`}
              className="inline-flex items-center justify-center rounded-xl bg-red-500/20 px-3.5 py-1.5 text-xs font-bold text-red-200 hover:bg-red-500/30 transition-colors w-fit"
            >
              👉 Click here to Sign Up
            </Link>
          )}
          {error.includes("already exists") && (
            <Link
              href={`/login${trimmedPrompt ? `?prompt=${encodeURIComponent(trimmedPrompt)}` : ""}`}
              className="inline-flex items-center justify-center rounded-xl bg-red-500/20 px-3.5 py-1.5 text-xs font-bold text-red-200 hover:bg-red-500/30 transition-colors w-fit"
            >
              👉 Click here to Log In
            </Link>
          )}
        </div>
      ) : null}

      <div className="mt-5 flex flex-col gap-2.5">
        {stage === "verify" ? (
          <>
            <button
              type="button"
              onClick={verifyCode}
              disabled={busyAction !== null}
              className="flex w-full items-center justify-center rounded-2xl bg-main py-3.5 text-sm font-bold text-[var(--bg-start)] transition-opacity hover:opacity-90 shadow-xs"
            >
              {busyAction === "verify" ? "Verifying..." : isSignup ? "Create account" : "Continue"}
            </button>
            <button
              type="button"
              onClick={() => {
                setStage("details");
                setCode("");
                setMessage(null);
                setError(null);
                setCooldownSeconds(0);
              }}
              disabled={busyAction !== null}
              className="flex w-full items-center justify-center rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-soft)] py-2.5 text-sm font-semibold text-main transition-colors hover:bg-[var(--surface)]"
            >
              Edit email
            </button>
            <button
              type="button"
              onClick={requestCode}
              disabled={busyAction !== null || cooldownSeconds > 0}
              className="flex w-full items-center justify-center rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-soft)] py-2.5 text-sm font-semibold text-main transition-colors hover:bg-[var(--surface)] disabled:opacity-50"
            >
              {busyAction === "request" ? "Sending..." : cooldownSeconds > 0 ? `Resend in ${cooldownSeconds}s` : "Resend code"}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={requestCode}
            disabled={busyAction !== null}
            className="flex w-full items-center justify-center rounded-2xl bg-main py-3.5 text-sm font-bold text-[var(--bg-start)] transition-opacity hover:opacity-90 shadow-xs"
          >
            {busyAction === "request" ? "Sending code..." : "Continue with email"}
          </button>
        )}
      </div>

      <p className="mt-5 text-center text-xs font-medium text-soft">
        {isSignup ? "Already have an account?" : "Need an account?"}{" "}
        <Link href={alternateHref} className="font-bold text-sky-400 hover:underline">
          {isSignup ? "Log in" : "Sign up"}
        </Link>
      </p>
    </div>
  );
}