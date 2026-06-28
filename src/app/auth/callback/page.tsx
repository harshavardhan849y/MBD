"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { createBrowserSupabaseClient, getSupabaseAccessToken, isSupabaseConfigured } from "@/lib/supabase";

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [message, setMessage] = useState("Finishing sign-in...");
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

        if (!accessToken) {
          throw new Error("Supabase did not return a session.");
        }

        const response = await fetch("/api/auth/supabase/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accessToken }),
        });
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;

        if (!response.ok) {
          throw new Error(payload?.error ?? "MDB could not finalize sign-in.");
        }

        if (cancelled) {
          return;
        }

        setMessage("Redirecting to MDB...");
        const nextPath = searchParams.get("next");
        router.replace(nextPath && nextPath.startsWith("/") ? nextPath : "/");
        router.refresh();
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
    <main className="relative flex min-h-screen items-center justify-center px-4">
      <div className="panel auth-modal w-full max-w-md p-6 text-center sm:p-7">
        <h1 className="text-[1.8rem] font-semibold text-main">MDB</h1>
        {error ? <div className="status-danger mt-4">{error}</div> : <p className="mt-4 text-sm text-muted">{message}</p>}
      </div>
    </main>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <main className="relative flex min-h-screen items-center justify-center px-4">
          <div className="panel auth-modal w-full max-w-md p-6 text-center sm:p-7">
            <h1 className="text-[1.8rem] font-semibold text-main">MDB</h1>
            <p className="mt-4 text-sm text-muted">Finishing sign-in...</p>
          </div>
        </main>
      }
    >
      <AuthCallbackContent />
    </Suspense>
  );
}
