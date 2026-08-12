// src/components/landing-page.tsx
"use client";

import {
  ArrowRight,
  Folder as FolderIcon,
  FolderPlus,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  Paperclip,
  Plus,
  Search,
  Settings2,
  SquarePen,
  Video,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { useTheme } from "@/components/theme-root";
import { cn } from "@/lib/utils";

export function LandingPage() {
  const router = useRouter();
  const { activeWallpaperStyle } = useTheme();
  const [draft, setDraft] = useState("");
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isDeepResearch, setIsDeepResearch] = useState(false);
  const [isPlusMenuOpen, setIsPlusMenuOpen] = useState(false);

  function storePendingPromptAndNavigate(path: "/login" | "/signup", customPrompt?: string) {
    const promptToUse = (customPrompt ?? draft).trim();
    if (promptToUse) {
      try {
        sessionStorage.setItem("mbd_pending_prompt", promptToUse);
      } catch (err) {
        // Fallback gracefully
      }
    }
    router.push(path);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim()) return;
    storePendingPromptAndNavigate("/login");
  }

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-[var(--bg-start)] text-main font-sans selection:bg-purple-500/20">
      {/* Ambient Glassmorphic Brand Accent Radial Glow */}
      <div className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(circle_at_50%_30%,rgba(147,51,234,0.12),transparent_65%)]" />

      {/* Wallpaper Background Overlay Container — 1:1 Parity with Workspace */}
      <div
        suppressHydrationWarning
        className="pointer-events-none absolute inset-0 z-0 transition-all duration-500 ease-out"
        style={activeWallpaperStyle}
      />

      <div
        className={cn(
          "relative z-10 grid h-full min-h-0 w-full transition-[grid-template-columns] duration-300 ease-in-out",
          isSidebarOpen ? "lg:grid-cols-[260px_minmax(0,1fr)]" : "lg:grid-cols-[0px_minmax(0,1fr)]"
        )}
      >
        {/* Collapsible Guest Sidebar Matching Logged-In Workspace Structure */}
        <aside className="hidden min-h-0 flex-col overflow-hidden border-r border-[var(--border)] bg-[var(--panel)]/80 backdrop-blur-2xl lg:flex">
          <div className="flex h-full w-[260px] flex-col justify-between">
            <div>
              {/* Top Header with Custom Logo & Collapse Toggle */}
              <div className="flex items-center justify-between gap-2.5 px-4 pb-2 pt-4 border-b border-[var(--border)]/40">
                <div className="flex items-center gap-2.5 text-main">
                  <img
                    src="/custom-logo.png"
                    alt="MBD AI Logo"
                    className="h-7 w-7 rounded-full object-cover shadow-xs border border-[var(--border-strong)]"
                  />
                  <span className="text-sm font-bold tracking-wide text-main">MBD AI</span>
                </div>
                <div className="flex items-center gap-1.5 text-soft">
                  <button
                    type="button"
                    onClick={() => storePendingPromptAndNavigate("/login")}
                    className="p-1.5 hover:text-main transition-colors rounded-lg hover:bg-[var(--surface-soft)]"
                    title="Search"
                  >
                    <Search className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsSidebarOpen(false)}
                    className="p-1.5 hover:text-main transition-colors rounded-lg hover:bg-[var(--surface-soft)]"
                    title="Collapse sidebar"
                  >
                    <PanelLeftClose className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* "New Chat" Action CTA Button Matching Workspace Style 1:1 */}
              <div className="px-2 pt-3">
                <button
                  type="button"
                  onClick={() => setDraft("")}
                  className="flex w-full items-center gap-3 rounded-xl bg-[var(--surface-soft)] px-3 py-2 text-sm font-semibold text-main transition-colors hover:bg-[var(--surface-muted)]"
                >
                  <SquarePen className="h-4.5 w-4.5 text-main" />
                  <span>New chat</span>
                </button>
              </div>

              {/* Main Menu Nav Links */}
              <div className="mt-2.5 px-2 space-y-0.5">
                <button
                  type="button"
                  onClick={() => storePendingPromptAndNavigate("/login")}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
                >
                  <ImageIcon className="h-4 w-4 text-soft" />
                  <span>Images</span>
                </button>

                <button
                  type="button"
                  onClick={() => storePendingPromptAndNavigate("/login")}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
                >
                  <Video className="h-4 w-4 text-soft" />
                  <span>Videos</span>
                </button>

                <button
                  type="button"
                  onClick={() => storePendingPromptAndNavigate("/login")}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
                >
                  <FolderIcon className="h-4 w-4 text-soft" />
                  <span>Library</span>
                </button>
              </div>

              {/* Recent Chats Section Header with Empty State */}
              <div className="mt-4 px-3 flex-1 overflow-y-auto no-scrollbar">
                <div className="px-1 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-soft/70">
                  Recent Chats
                </div>
                <p className="px-1 py-2 text-xs text-soft/50 font-normal">
                  No conversations yet.
                </p>
              </div>
            </div>

            {/* Clean Bottom Utility Links (Unauthenticated Guest Sidebar — No Fake History) */}
            <div className="p-3 border-t border-[var(--border)]/40 space-y-0.5">
              <button
                type="button"
                onClick={() => storePendingPromptAndNavigate("/login")}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
              >
                <Settings2 className="h-4 w-4 text-soft" />
                <span>Settings</span>
              </button>
              <button
                type="button"
                onClick={() => storePendingPromptAndNavigate("/login")}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main"
              >
                <HelpCircle className="h-4 w-4 text-soft" />
                <span>Help</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Landing Area — 1:1 Geometry and Top Flush Header Matching Workspace */}
        <section className="relative flex w-full min-h-0 flex-col overflow-hidden pt-14">
          {/* Top Navigation Header — Flush & Transparent like workspace.tsx */}
          <header className="absolute left-0 top-0 z-20 flex h-14 w-full shrink-0 items-center justify-between bg-transparent px-4">
            <div>
              {!isSidebarOpen && (
                <button
                  type="button"
                  onClick={() => setIsSidebarOpen(true)}
                  className="hidden h-8 w-8 items-center justify-center rounded-xl text-soft transition-colors hover:bg-[var(--surface-soft)] hover:text-main lg:flex"
                  title="Open sidebar"
                >
                  <PanelLeftOpen className="h-[18px] w-[18px]" />
                </button>
              )}
            </div>

            {/* Top Right Universal Auth Header */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => storePendingPromptAndNavigate("/login")}
                className="rounded-full border border-[var(--border-strong)] bg-[var(--surface-soft)]/80 px-4 py-1.5 text-xs font-semibold text-main transition-colors hover:bg-[var(--surface)] shadow-2xs"
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => storePendingPromptAndNavigate("/signup")}
                className="flex items-center gap-1.5 rounded-full bg-purple-600 px-4.5 py-1.5 text-xs font-bold text-white transition-opacity hover:bg-purple-700 shadow-md shadow-purple-600/20"
              >
                <span>Sign up for free</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </header>

          {/* Center Workspace Content — Perfectly Centered 1:1 Hero State */}
          <div className="flex flex-1 flex-col items-center justify-center px-4 no-scrollbar pb-20 pt-0 min-h-[calc(100vh-8rem)]">
            <div className="mx-auto flex w-full max-w-3xl flex-col items-center justify-center my-auto animate-in fade-in duration-500">
              <h1 className="mb-10 text-center text-3xl font-normal tracking-tight text-main sm:text-4xl">
                Hi, let&apos;s get started
              </h1>

              {/* 1:1 Input Search Bar Container matching workspace.tsx */}
              <form onSubmit={handleSubmit} className="w-full max-w-2xl mb-8 relative">
                <div className="relative flex items-center rounded-full border border-[var(--border-strong)] bg-[var(--surface-soft)] backdrop-blur-xl p-2 shadow-xl transition-all focus-within:border-[var(--border-strong)] focus-within:ring-2 focus-within:ring-purple-500/20">
                  <div className="relative flex items-center gap-1.5 ml-1">
                    <button
                      type="button"
                      onClick={() => setIsPlusMenuOpen(!isPlusMenuOpen)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-soft transition-colors hover:bg-[var(--surface-muted)] hover:text-main"
                      title="Add tools, files, or connectors"
                    >
                      <Plus className="h-5 w-5" />
                    </button>

                    {/* Plus Action Popover Dropdown (Matches ChatGPT & Gemini 1:1) */}
                    {isPlusMenuOpen && (
                      <>
                        <div className="fixed inset-0 z-[990]" onClick={() => setIsPlusMenuOpen(false)} />
                        <div className="absolute left-0 bottom-full mb-2.5 w-72 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-2 shadow-2xl backdrop-blur-3xl animate-in zoom-in-95 duration-150 z-[999] space-y-1 text-left">
                          <button
                            type="button"
                            onClick={() => {
                              setIsPlusMenuOpen(false);
                              setIsDeepResearch(!isDeepResearch);
                            }}
                            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-main hover:bg-[var(--surface-soft)] transition-colors"
                          >
                            <div className="flex items-center gap-2.5">
                              <Globe className="h-4 w-4 text-purple-500" />
                              <div>
                                <div>Deep Research</div>
                                <div className="text-[10px] text-soft/80 font-normal">Multi-source web search & deep analysis</div>
                              </div>
                            </div>
                            {isDeepResearch && <span className="h-2 w-2 rounded-full bg-purple-500" />}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsPlusMenuOpen(false);
                              storePendingPromptAndNavigate("/login");
                            }}
                            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-main hover:bg-[var(--surface-soft)] transition-colors"
                          >
                            <div className="flex items-center gap-2.5">
                              <Paperclip className="h-4 w-4 text-sky-400" />
                              <div>
                                <div>Upload files or photos</div>
                                <div className="text-[10px] text-soft/80 font-normal">From computer or device</div>
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsPlusMenuOpen(false);
                              storePendingPromptAndNavigate("/login");
                            }}
                            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-main hover:bg-[var(--surface-soft)] transition-colors"
                          >
                            <div className="flex items-center gap-2.5">
                              <FolderPlus className="h-4 w-4 text-amber-400" />
                              <div>
                                <div>Add from Library</div>
                                <div className="text-[10px] text-soft/80 font-normal">Browse models & resources</div>
                              </div>
                            </div>
                          </button>
                        </div>
                      </>
                    )}

                    {/* Active Deep Research Tool Badge Pill */}
                    {isDeepResearch && (
                      <div className="flex items-center gap-1.5 rounded-full bg-purple-600/15 border border-purple-600/30 px-3 py-1 text-xs font-bold text-purple-600 dark:text-purple-400 animate-in fade-in zoom-in-95 duration-150 shrink-0">
                        <Globe className="h-3.5 w-3.5" />
                        <span>Deep Research</span>
                        <button
                          type="button"
                          onClick={() => setIsDeepResearch(false)}
                          className="ml-0.5 text-purple-600/70 hover:text-purple-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Ask anything..."
                    className="w-full bg-transparent py-2.5 pl-3 pr-24 text-[15px] leading-relaxed text-main outline-none placeholder:text-[#5C5C5C]"
                  />

                  <div className="absolute right-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => storePendingPromptAndNavigate("/login")}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-soft transition-colors hover:bg-[var(--surface-muted)] hover:text-main"
                      title="Voice input"
                    >
                      <Mic className="h-4 w-4" />
                    </button>

                    <button
                      type="submit"
                      disabled={!draft.trim()}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-600 text-white font-bold transition-all hover:opacity-90 disabled:opacity-20 shadow-xs"
                      title="Send message"
                    >
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>

          {/* Footer Notice with Terms & Privacy Link */}
          <footer className="w-full py-3 text-center text-[11px] font-medium text-soft/60 border-t border-[var(--border)]/20">
            MBD AI can make mistakes. Verify critical details. By using MBD AI, you agree to our{" "}
            <a href="/terms" className="underline hover:text-main transition-colors">Terms of Service</a>
            {" "}&amp;{" "}
            <a href="/privacy" className="underline hover:text-main transition-colors">Privacy Policy</a>.
          </footer>
        </section>
      </div>
    </main>
  );
}