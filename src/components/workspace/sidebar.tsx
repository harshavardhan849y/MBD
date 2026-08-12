"use client";

import Link from "next/link";
import {
  FolderPlus,
  Folder as FolderIcon,
  History,
  LogOut,
  MessageSquarePlus,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  Search,
  Settings,
  X,
} from "lucide-react";
import type { Chat, ChatFolder, User } from "@/lib/types";
import { cn, getInitials } from "@/lib/utils";

interface WorkspaceSidebarProps {
  user: User;
  chats: Chat[];
  folders?: ChatFolder[];
  selectedChatId: string | "new";
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  onSelectChat: (id: string | "new") => void;
  onNewChat: () => void;
  onCreateFolder?: () => void;
  onOpenSettings: (tab?: string) => void;
  onLogout: () => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
}

export function WorkspaceSidebar({
  user,
  chats,
  folders = [],
  selectedChatId,
  isSidebarOpen,
  onToggleSidebar,
  onSelectChat,
  onNewChat,
  onCreateFolder,
  onOpenSettings,
  onLogout,
  searchQuery,
  onSearchQueryChange,
}: WorkspaceSidebarProps) {
  const pinnedChats = chats.filter((chat) => chat.isPinned);
  const recentChats = chats.filter((chat) => !chat.isPinned);

  const filteredPinned = pinnedChats.filter((chat) =>
    chat.title.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const filteredRecent = recentChats.filter((chat) =>
    chat.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 md:hidden animate-in fade-in duration-200"
          onClick={onToggleSidebar}
        />
      )}

      <aside
        className={cn(
          "flex flex-col border-r border-[var(--border)] bg-[var(--surface-soft)]/95 backdrop-blur-2xl transition-all duration-300 z-50 shrink-0 font-sans",
          // Mobile fixed overlay drawer vs Desktop relative sidebar
          "max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:h-full max-md:shadow-2xl",
          isSidebarOpen
            ? "w-72 max-md:translate-x-0"
            : "w-16 max-md:-translate-x-full"
        )}
      >
      {/* Brand & Sidebar Toggle */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-[var(--border)]">
        {isSidebarOpen ? (
          <div className="flex items-center gap-3">
            <img
              src="/custom-logo.png"
              alt="MBD AI Logo"
              className="h-8 w-8 rounded-full object-cover shadow-sm border border-[var(--border-strong)]"
            />
            <span className="text-base font-extrabold tracking-tight text-main">
              MBD AI
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-soft hover:bg-[var(--surface)] hover:text-main transition-colors mx-auto"
            title="Expand Sidebar"
          >
            <PanelLeftOpen className="h-5 w-5" />
          </button>
        )}

        {isSidebarOpen && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-soft hover:bg-[var(--surface)] hover:text-main transition-colors"
            title="Collapse Sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* New Chat CTA Button */}
      <div className="p-3">
        <button
          type="button"
          onClick={onNewChat}
          className={cn(
            "flex w-full items-center gap-3 rounded-2xl bg-[var(--accent)] text-white font-bold transition-all shadow-md hover:brightness-110 active:scale-[0.98]",
            isSidebarOpen ? "px-4 py-3 text-sm" : "h-10 w-10 justify-center p-0 mx-auto"
          )}
          title="Start New Conversation"
        >
          <MessageSquarePlus className="h-5 w-5 shrink-0" />
          {isSidebarOpen && <span>New Chat</span>}
        </button>
      </div>

      {/* Search Input Filter */}
      {isSidebarOpen && (
        <div className="px-3 pb-2">
          <div className="relative flex items-center">
            <Search className="absolute left-3 h-4 w-4 text-soft/60 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search conversations..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2 pl-9 pr-8 text-xs text-main placeholder:text-soft/50 outline-none focus:border-[var(--accent)] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange("")}
                className="absolute right-2.5 text-soft hover:text-main p-0.5"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Chat Lists Area */}
      <div className="flex-1 overflow-y-auto px-2 space-y-4 no-scrollbar">
        {/* Pinned Section */}
        {filteredPinned.length > 0 && (
          <div>
            {isSidebarOpen && (
              <div className="px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-soft/70 flex items-center gap-1.5">
                <Pin className="h-3 w-3" />
                <span>Pinned</span>
              </div>
            )}
            <div className="mt-1 space-y-1">
              {filteredPinned.map((chat) => (
                <button
                  key={chat.id}
                  type="button"
                  onClick={() => onSelectChat(chat.id)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl transition-all text-left",
                    isSidebarOpen ? "px-3 py-2.5 text-xs font-semibold" : "h-10 w-10 justify-center p-0 mx-auto",
                    selectedChatId === chat.id
                      ? "bg-[var(--surface)] text-[var(--accent)] shadow-xs border border-[var(--border-strong)]"
                      : "text-soft hover:bg-[var(--surface)] hover:text-main"
                  )}
                  title={chat.title}
                >
                  <Pin className="h-4 w-4 shrink-0 text-amber-400" />
                  {isSidebarOpen && <span className="truncate">{chat.title}</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Folders Section */}
        {isSidebarOpen && (
          <div>
            <div className="px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-soft/70 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <FolderIcon className="h-3 w-3 text-indigo-400" />
                <span>Folders</span>
              </div>
              {onCreateFolder && (
                <button
                  type="button"
                  onClick={onCreateFolder}
                  className="text-soft hover:text-[var(--accent)] transition-colors p-0.5"
                  title="Create Folder"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="mt-1 space-y-1">
              {folders.length === 0 ? (
                <p className="px-3 py-1.5 text-[11px] text-soft/50 italic">No custom folders</p>
              ) : (
                folders.map((folder) => (
                  <div
                    key={folder.id}
                    className="flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-soft rounded-xl hover:bg-[var(--surface)] hover:text-main cursor-pointer transition-colors"
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: folder.color || "#6366F1" }} />
                    <span className="truncate flex-1">{folder.name}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Recent Conversations Section */}
        <div>
          {isSidebarOpen && (
            <div className="px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-soft/70 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <History className="h-3 w-3" />
                <span>Recent</span>
              </div>
              <Link
                href="/history"
                className="text-[10px] text-[var(--accent)] hover:underline lowercase font-medium"
              >
                view all
              </Link>
            </div>
          )}
          <div className="mt-1 space-y-1">
            {filteredRecent.length === 0 && isSidebarOpen ? (
              <p className="px-3 py-2 text-xs text-soft/50 italic">
                {searchQuery ? "No matching chats" : "No chats yet"}
              </p>
            ) : (
              filteredRecent.map((chat) => (
                <button
                  key={chat.id}
                  type="button"
                  onClick={() => onSelectChat(chat.id)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl transition-all text-left",
                    isSidebarOpen ? "px-3 py-2.5 text-xs font-medium" : "h-10 w-10 justify-center p-0 mx-auto",
                    selectedChatId === chat.id
                      ? "bg-[var(--surface)] text-[var(--accent)] font-semibold shadow-xs border border-[var(--border-strong)]"
                      : "text-soft hover:bg-[var(--surface)] hover:text-main"
                  )}
                  title={chat.title}
                >
                  <span className="h-2 w-2 rounded-full bg-slate-400/40 shrink-0" />
                  {isSidebarOpen && <span className="truncate">{chat.title}</span>}
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* User Footer Profile & Settings */}
      <div className="border-t border-[var(--border)] p-2 space-y-1 bg-[var(--surface-soft)]">
        <button
          type="button"
          onClick={() => onOpenSettings()}
          className={cn(
            "flex w-full items-center gap-3 rounded-xl text-soft hover:bg-[var(--surface)] hover:text-main transition-colors",
            isSidebarOpen ? "px-3 py-2.5 text-xs font-semibold" : "h-10 w-10 justify-center p-0 mx-auto"
          )}
          title="Settings"
        >
          <Settings className="h-4 w-4 shrink-0 text-slate-400" />
          {isSidebarOpen && <span>Settings</span>}
        </button>

        <div
          className={cn(
            "flex items-center justify-between rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-2",
            !isSidebarOpen && "justify-center"
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-xs font-bold text-white shadow-xs">
              {getInitials(user.name)}
            </div>
            {isSidebarOpen && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-main">{user.name}</p>
                <p className="truncate text-[10px] text-soft/70">{user.email}</p>
              </div>
            )}
          </div>

          {isSidebarOpen && (
            <button
              type="button"
              onClick={onLogout}
              className="p-1.5 rounded-lg text-soft hover:bg-red-500/10 hover:text-red-400 transition-colors"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </aside>
    </>
  );
}
