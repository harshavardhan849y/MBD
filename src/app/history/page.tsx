import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Share2 } from "lucide-react";

import { getCurrentUser } from "@/lib/session";
import { getChatsForUser } from "@/lib/storage";
import { formatTimestamp } from "@/lib/utils";

export default async function HistoryPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const chats = await getChatsForUser(user.id);

  return (
    <main className="relative h-[100dvh] overflow-hidden px-3 pb-3 pt-16 sm:px-5 sm:pb-5 sm:pt-20">
      <div className="orb orb-a left-[-5rem] top-12 h-40 w-40 opacity-60" />
      <div className="orb orb-b bottom-0 right-[-2rem] h-44 w-44 opacity-55" />

      <div className="mx-auto flex h-full max-w-[1280px] flex-col">
        <div className="flex flex-col gap-4 px-1 pt-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">History</p>
            <h1 className="mt-2 text-[2rem] font-semibold text-main sm:text-[2.3rem]">Saved chats</h1>
          </div>

          <Link href="/" className="button-secondary">
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
        </div>

        <div className="mt-6 min-h-0 flex-1 overflow-y-auto pr-1">
          <div className="mx-auto max-w-[58rem] space-y-2">
            {chats.length ? (
              chats.map((chat) => (
                <article key={chat.id} className="surface-soft px-4 py-4 sm:px-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-medium text-main">{chat.title}</h2>
                      <div className="mt-2">
                        <span className="pill text-xs font-medium capitalize">{chat.category}</span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-muted">
                        {chat.messages.at(-1)?.content ?? "No conversation yet."}
                      </p>
                      <p className="mt-3 text-xs text-soft">{formatTimestamp(chat.updatedAt)}</p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Link href={`/?chat=${chat.id}`} className="button-primary">
                        Open
                      </Link>
                      {chat.shareId ? (
                        <Link href={`/share/${chat.shareId}`} className="button-secondary">
                          <Share2 className="h-4 w-4" />
                          Shared view
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </article>
              ))
            ) : (
              <div className="surface-soft px-6 py-8 text-center rounded-3xl border border-[var(--border)] flex flex-col items-center">
                <p className="text-base font-bold text-main">No saved chats yet</p>
                <p className="mt-1 text-xs text-soft max-w-sm">
                  Start a new conversation with MBD AI to explore multi-model assistance, web search, and document analysis.
                </p>
                <Link href="/" className="button-primary mt-4">
                  Start New Chat
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
