// src/app/auth/callback/page.tsx
"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";

import { LandingPage } from "@/components/landing-page";
import { createBrowserSupabaseClient, getSupabaseAccessToken, isSupabaseConfigured } from "@/lib/supabase";

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function finishSignIn() {
      if (!isSupabaseConfigured()) {
        setError("Supabase is not configured yet.");
        return;
      }

      try {
        const supabase = createBrowserSupabaseClient();
        const code = searchParams.get("code");

        if (code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            throw exchangeError;
          }
        }

        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) {
          throw sessionError;
        }

        const accessToken = getSupabaseAccessToken(session);
        const refreshToken = session?.refresh_token;

        if (!accessToken) {
          throw new Error("Supabase did not return a session.");
        }

        const response = await fetch("/api/auth/supabase/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accessToken, refreshToken }),
        });
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;

        if (!response.ok) {
          throw new Error(payload?.error ?? "MDB could not finalize sign-in.");
        }

        if (cancelled) {
          return;
        }

        const nextPath = searchParams.get("next");
        const targetPath = nextPath && nextPath.startsWith("/") ? nextPath : "/";
        window.location.href = targetPath;
      } catch (callbackError) {
        if (cancelled) {
          return;
        }

        setError(callbackError instanceof Error ? callbackError.message : "Sign-in could not be completed.");
      }
    }

    finishSignIn();

    return () => {
      cancelled = true;
    };
  }, [router, searchParams]);

  return (
    <div className="relative z-10 w-full max-w-[460px] rounded-[28px] border border-[var(--border-strong)] bg-[var(--panel)] backdrop-blur-2xl p-8 sm:p-9 text-center shadow-2xl animate-in fade-in zoom-in-95 duration-200 font-sans text-main">
      <div className="flex items-center justify-center gap-2.5 mb-6">
        <img src="/custom-logo.png" alt="MBD AI Logo" className="h-7.5 w-7.5 rounded-full object-cover shadow-xs border border-[var(--border-strong)]" />
        <span className="text-base font-bold tracking-wide text-main">MBD AI</span>
      </div>

      {error ? (
        <div>
          <div className="rounded-2xl bg-red-500/10 p-4 text-xs font-medium text-red-400 border border-red-500/20 leading-relaxed mb-5">
            {error}
          </div>
          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center rounded-2xl bg-purple-600 hover:bg-purple-700 py-3.5 text-sm font-bold text-white transition-all shadow-md shadow-purple-600/20"
          >
            Return to Log in
          </Link>
        </div>
      ) : (
        <div className="py-6 flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-8 w-8 text-purple-600 dark:text-purple-400 animate-spin mb-1" />
          <h2 className="text-xl font-extrabold text-main tracking-tight">Completing sign-in...</h2>
          <p className="text-xs font-medium text-soft">Redirecting directly to your workspace...</p>
        </div>
      )}
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <div className="relative min-h-screen w-full overflow-hidden">
      {/* Background Landing Page */}
      <div className="absolute inset-0 pointer-events-none select-none">
        <LandingPage />
      </div>

      {/* Seamless Glassmorphism Backdrop Overlay */}
      <main className="relative z-10 flex h-[100dvh] items-center justify-center px-4 bg-black/30 backdrop-blur-md">
        <Suspense
          fallback={
            <div className="relative z-10 w-full max-w-[460px] rounded-[28px] border border-[var(--border-strong)] bg-[var(--panel)] backdrop-blur-2xl p-8 sm:p-9 text-center shadow-2xl font-sans text-main">
              <div className="flex items-center justify-center gap-2.5 mb-6">
                <img src="/custom-logo.png" alt="MBD AI Logo" className="h-7.5 w-7.5 rounded-full object-cover shadow-xs border border-[var(--border-strong)]" />
                <span className="text-base font-bold tracking-wide text-main">MBD AI</span>
              </div>
              <div className="py-6 flex flex-col items-center justify-center gap-3">
                <Loader2 className="h-8 w-8 text-purple-600 dark:text-purple-400 animate-spin mb-1" />
                <h2 className="text-xl font-extrabold text-main tracking-tight">Completing sign-in...</h2>
                <p className="text-xs font-medium text-soft">Redirecting directly to your workspace...</p>
              </div>
            </div>
          }
        >
          <AuthCallbackContent />
        </Suspense>
      </main>
    </div>
  );
}
