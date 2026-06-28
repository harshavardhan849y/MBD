"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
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

function getFriendlySupabaseError(message: string) {
  const lowered = message.toLowerCase();

  if (lowered.includes("rate limit")) {
    return "Too many attempts just now. Please wait a moment and try again.";
  }

  if (lowered.includes("invalid login credentials") || lowered.includes("token has expired") || lowered.includes("invalid token")) {
    return "That code looks invalid or expired. Please request a fresh one.";
  }

  if (lowered.includes("email not confirmed")) {
    return "Your email is not confirmed yet. Please use the latest code we sent.";
  }

  if (lowered.includes("user already registered")) {
    return "An account already exists for that email. Try logging in instead.";
  }

  if (lowered.includes("signup is disabled")) {
    return "Email sign-up is disabled in Supabase right now.";
  }

  return message;
}

export function AuthCard({ mode, initialPrompt }: AuthCardProps) {
  const router = useRouter();
  const [stage, setStage] = useState<"details" | "verify">("details");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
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

  async function finalizeSupabaseSession(accessToken: string) {
    const response = await fetch("/api/auth/supabase/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessToken }),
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

          setExpiresAt(new Date(Date.now() + 10 * 60 * 1000).toISOString());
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

        setExpiresAt(result.payload?.expiresAt ?? null);
        setCooldownSeconds(60);
        setMessage(result.payload?.message ?? `Code sent to ${trimmedEmail}. Check your inbox.`);
        setStage("verify");
      } catch (requestError) {
        const nextMessage = requestError instanceof Error ? getFriendlySupabaseError(requestError.message) : "Could not send the code.";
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

          if (!accessToken) {
            throw new Error("Supabase did not return a session after OTP verification.");
          }

          await finalizeSupabaseSession(accessToken);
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

  const alternateHref = isSignup
    ? `/login${trimmedPrompt ? `?prompt=${encodeURIComponent(trimmedPrompt)}` : ""}`
    : `/signup${trimmedPrompt ? `?prompt=${encodeURIComponent(trimmedPrompt)}` : ""}`;

  return (
    <main className="relative h-[100dvh] overflow-hidden px-3 pb-4 pt-16 sm:px-6 sm:pb-6 sm:pt-20">
      <div className="orb orb-a left-[-5rem] top-12 h-40 w-40 opacity-60" />
      <div className="orb orb-b bottom-0 right-[-2rem] h-44 w-44 opacity-55" />

      <div className="mx-auto flex h-full max-w-[80rem] items-center justify-center px-2 py-4">
        <div className="auth-backdrop absolute inset-0" />

        <div className="panel auth-modal relative z-10 w-full max-w-[28.5rem] p-6 sm:p-7">
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center gap-3 text-sm font-medium text-main">
              <div className="brand-badge flex h-10 w-10 items-center justify-center rounded-full text-sm font-medium">
                M
              </div>
              <span className="tracking-[0.18em]">MDB</span>
            </Link>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="button-secondary h-11 w-11 p-0"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-8 text-center">
            <h1 className="text-[2rem] font-semibold leading-tight text-main sm:text-[2.25rem]">
              {isSignup ? "Sign up" : "Log in"}
            </h1>
            <p className="mt-3 text-sm leading-6 text-muted">
              {trimmedPrompt
                ? "Your prompt is ready. Continue with Google or email."
                : "Continue with Google or email."}
            </p>
            <p className="mt-4 text-sm text-soft">
              {supabaseReady
                ? "Supabase auth is active for Google sign-in and email OTP."
                : "Secure passwordless sign-in with a one-time email code."}
            </p>
          </div>

          <div className="mt-7 space-y-3">
            <button type="button" onClick={handleGoogleIntent} disabled={busyAction !== null} className="auth-provider w-full">
              <GoogleMark />
              {busyAction === "google" ? "Opening Google..." : "Continue with Google"}
            </button>

            <div className="auth-divider">
              <span>or</span>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-main">Email</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="field"
                autoComplete="email"
              />
              {stage === "details" ? (
                <p className="mt-2 text-sm text-soft">
                  We&apos;ll send a one-time code to your email. It expires in 10 minutes.
                </p>
              ) : null}
            </label>

            {stage === "verify" ? (
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-main">OTP</span>
                <input
                  inputMode="numeric"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  placeholder="6-digit code"
                  className="field"
                  autoComplete="one-time-code"
                />
              </label>
            ) : null}
          </div>

          {message ? <div className="status-success mt-5">{message}</div> : null}
          {error ? <div className="status-danger mt-5">{error}</div> : null}

          <div className="mt-6 flex flex-col gap-3">
            {stage === "verify" ? (
              <>
                <button type="button" onClick={verifyCode} disabled={busyAction !== null} className="button-primary w-full">
                  {busyAction === "verify" ? "Verifying..." : isSignup ? "Create account" : "Continue"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStage("details");
                    setCode("");
                    setMessage(null);
                    setError(null);
                    setExpiresAt(null);
                    setCooldownSeconds(0);
                  }}
                  disabled={busyAction !== null}
                  className="button-secondary w-full"
                >
                  Edit email
                </button>
                <button
                  type="button"
                  onClick={requestCode}
                  disabled={busyAction !== null || cooldownSeconds > 0}
                  className="button-secondary w-full"
                >
                  {busyAction === "request" ? "Sending..." : cooldownSeconds > 0 ? `Resend in ${cooldownSeconds}s` : "Resend code"}
                </button>
                <p className="text-center text-xs text-soft">
                  Use the latest code only. Older codes stop working after a resend.
                </p>
              </>
            ) : (
              <button type="button" onClick={requestCode} disabled={busyAction !== null} className="button-primary w-full">
                {busyAction === "request" ? "Sending code..." : "Continue with email"}
              </button>
            )}
          </div>

          {stage === "verify" && expiresAt ? (
            <p className="mt-4 text-center text-sm text-soft">
              Code expires at{" "}
              {new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(expiresAt))}
            </p>
          ) : null}

          <p className="mt-5 text-center text-sm text-soft">You can edit profile details after login.</p>

          <p className="mt-4 text-center text-sm text-muted">
            {isSignup ? "Already have an account?" : "Need an account?"}{" "}
            <Link href={alternateHref} className="link-accent font-medium underline underline-offset-4">
              {isSignup ? "Log in" : "Sign up"}
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
