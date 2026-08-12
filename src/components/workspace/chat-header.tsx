"use client";

import {
  Copy,
  Download,
  FileText,
  MoreHorizontal,
  PanelLeftOpen,
  Pin,
  PinOff,
  Share2,
  Trash2,
} from "lucide-react";
import type { Chat } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useState } from "react";

interface ChatHeaderProps {
  activeChat: Chat | null;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  onShareChat: () => void;
  onPinToggle: () => void;
  onDuplicateChat: () => void;
  onExportChat: () => void;
  onDeleteChat: () => void;
  isShareBusy: boolean;
}

export function ChatHeader({
  activeChat,
  isSidebarOpen,
  onToggleSidebar,
  onShareChat,
  onPinToggle,
  onDuplicateChat,
  onExportChat,
  onDeleteChat,
  isShareBusy,
}: ChatHeaderProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--surface-soft)]/90 backdrop-blur-xl px-4 z-20 font-sans">
      <div className="flex items-center gap-3 min-w-0">
        {!isSidebarOpen && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-soft hover:text-main transition-colors"
            title="Open Sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}

        {activeChat ? (
          <div className="min-w-0">
            <h2 className="truncate text-sm font-extrabold text-main">
              {activeChat.title}
            </h2>
            <div className="flex items-center gap-2 text-[11px] text-soft">
              <span className="capitalize font-semibold text-[var(--accent)]">
                {activeChat.mode} mode
              </span>
              <span>•</span>
              <span>{activeChat.messages.length} messages</span>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <img
              src="/custom-logo.png"
              alt="MBD Logo"
              className="h-6 w-6 rounded-full object-cover border border-[var(--border)]"
            />
            <span className="text-sm font-extrabold text-main">MBD Workspace</span>
          </div>
        )}
      </div>

      {/* Right Controls */}
      {activeChat && (
        <div className="flex items-center gap-2 relative">
          <button
            type="button"
            onClick={onShareChat}
            disabled={isShareBusy}
            className="flex items-center gap-2 rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>{isShareBusy ? "Sharing..." : "Share Link"}</span>
          </button>

          {/* More Actions Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-soft hover:text-main transition-colors"
              title="More Actions"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            {isMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsMenuOpen(false)}
                />
                <div className="absolute right-0 top-10 z-50 w-48 rounded-2xl border border-[var(--border-strong)] bg-[var(--panel)] p-1.5 shadow-2xl backdrop-blur-2xl text-xs font-semibold text-main animate-in fade-in zoom-in-95 duration-150">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onPinToggle();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-soft hover:bg-[var(--surface-soft)] hover:text-main transition-colors"
                  >
                    {activeChat.isPinned ? (
                      <>
                        <PinOff className="h-4 w-4 text-amber-400" />
                        <span>Unpin Conversation</span>
                      </>
                    ) : (
                      <>
                        <Pin className="h-4 w-4 text-amber-400" />
                        <span>Pin Conversation</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onDuplicateChat();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-soft hover:bg-[var(--surface-soft)] hover:text-main transition-colors"
                  >
                    <Copy className="h-4 w-4 text-sky-400" />
                    <span>Duplicate Chat</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onExportChat();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-soft hover:bg-[var(--surface-soft)] hover:text-main transition-colors"
                  >
                    <Download className="h-4 w-4 text-emerald-400" />
                    <span>Export Markdown (.md)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      if (activeChat) {
                        import("@/lib/export").then((m) => m.exportChatAsJson(activeChat));
                      }
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-soft hover:bg-[var(--surface-soft)] hover:text-main transition-colors"
                  >
                    <FileText className="h-4 w-4 text-indigo-400" />
                    <span>Export JSON (.json)</span>
                  </button>

                  <div className="my-1 border-t border-[var(--border)]" />

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onDeleteChat();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-red-400 hover:bg-red-500/10 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Delete Conversation</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
