"use client";

import { ArrowUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

export function LandingPage() {
  const router = useRouter();
  const [draft, setDraft] = useState("");

  function buildPath(path: "/login" | "/signup") {
    const prompt = draft.trim();
    return prompt ? `${path}?prompt=${encodeURIComponent(prompt)}` : path;
  }

  function continueToLogin() {
    router.push(buildPath("/login"));
  }

  function continueToSignup() {
    router.push(buildPath("/signup"));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    continueToLogin();
  }

  return (
    <main className="relative h-[100dvh] overflow-hidden px-3 pb-4 pt-16 sm:px-6 sm:pb-6 sm:pt-20">
      <div className="orb orb-a left-[-5rem] top-10 h-40 w-40 opacity-60" />
      <div className="orb orb-b bottom-0 right-[-2rem] h-44 w-44 opacity-55" />

      <div className="mx-auto flex h-full max-w-[88rem] flex-col">
        <header className="fixed left-0 right-0 top-0 z-30 px-3 pt-4 sm:px-6 sm:pt-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <div className="brand-badge flex h-10 w-10 items-center justify-center rounded-full text-sm font-medium">
                M
              </div>
              <p className="text-sm font-medium tracking-[0.18em] text-main sm:text-[0.98rem]">MDB</p>

              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <button type="button" onClick={continueToLogin} className="button-secondary">
                  Log in
                </button>
                <button type="button" onClick={continueToSignup} className="button-primary">
                  Sign up
                </button>
              </div>
            </div>

            <div aria-hidden="true" className="h-10 w-10 shrink-0 sm:h-11 sm:w-11" />
          </div>
        </header>

        <section className="flex min-h-0 flex-1 items-center justify-center px-2 pb-8 pt-10 sm:pb-12 sm:pt-14">
          <div className="w-full max-w-[52rem] text-center">
            <h1 className="mx-auto max-w-[44rem] text-[2.25rem] font-semibold leading-[1.02] text-main sm:text-[3.55rem]">
              What can MDB help with?
            </h1>

            <form onSubmit={handleSubmit} className="mt-8 sm:mt-10">
              <div className="workspace-composer panel mx-auto max-w-[47rem] p-2.5 sm:p-3">
                <div className="flex items-center gap-2 sm:gap-3">
                  <input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="Ask MDB anything"
                    className="ghost-input h-12 min-w-0 flex-1 bg-transparent px-2 text-[0.98rem] sm:h-14 sm:text-[1.02rem]"
                  />
                  <button type="submit" className="button-primary h-11 w-11 shrink-0 p-0" aria-label="Continue">
                    <ArrowUp className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </form>

            <p className="mt-4 text-sm text-soft">Sign in to save chats, use voice, and share conversations.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
