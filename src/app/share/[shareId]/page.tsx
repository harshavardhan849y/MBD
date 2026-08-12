import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Globe2 } from "lucide-react";

import { getSharedChat } from "@/lib/storage";
import { cn, formatTimestamp } from "@/lib/utils";
import { FormattedContent } from "@/components/workspace/chat-thread";

interface SharedChatPageProps {
  params: Promise<{ shareId: string }>;
}

export default async function SharedChatPage({ params }: SharedChatPageProps) {
  const { shareId } = await params;
  const sharedChat = await getSharedChat(shareId);

  if (!sharedChat) {
    notFound();
  }

  return (
    <main className="relative min-h-screen overflow-hidden px-3 pb-3 pt-16 sm:px-5 sm:pb-5 sm:pt-20 font-sans">
      <div className="orb orb-a left-[-5rem] top-12 h-40 w-40 opacity-60" />
      <div className="orb orb-b bottom-0 right-[-2rem] h-44 w-44 opacity-55" />

      <div className="mx-auto max-w-[1100px]">
        <div className="flex flex-col gap-4 px-1 pt-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="surface-soft inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold text-soft border border-[var(--border)]">
              <Globe2 className="h-3.5 w-3.5 text-[var(--accent)]" />
              Shared Public View
            </div>
            <h1 className="mt-3 text-[2rem] font-extrabold text-main sm:text-[2.3rem] tracking-tight">{sharedChat.title}</h1>
            <p className="mt-1 text-xs font-medium text-soft">
              Shared by {sharedChat.ownerName} · {formatTimestamp(sharedChat.updatedAt)}
            </p>
          </div>

          <Link href="/" className="button-secondary">
            <ArrowLeft className="h-4 w-4" />
            Open Workspace
          </Link>
        </div>

        <div className="mx-auto mt-8 max-w-[52rem] space-y-4">
          {sharedChat.messages.map((message) => {
            const isUser = message.role === "user";
            return (
              <article
                key={message.id}
                className={cn(
                  "w-full rounded-3xl p-5 border shadow-sm transition-all",
                  isUser
                    ? "bg-[var(--accent)] text-white border-transparent ml-auto max-w-[42rem]"
                    : "bg-[var(--panel)] text-main border-[var(--border-strong)] backdrop-blur-xl max-w-[48rem]"
                )}
              >
                <p className={cn("text-[10px] font-extrabold uppercase tracking-wider mb-2 opacity-70", isUser ? "text-white" : "text-soft")}>
                  {isUser ? sharedChat.ownerName : "MBD AI"}
                </p>
                {isUser ? (
                  <p className="text-sm font-medium leading-relaxed whitespace-pre-wrap">{message.content}</p>
                ) : (
                  <FormattedContent content={message.content} />
                )}
                <p className={cn("mt-3 text-[10px] opacity-50 font-mono", isUser ? "text-white" : "text-soft")}>
                  {formatTimestamp(message.createdAt)}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}
