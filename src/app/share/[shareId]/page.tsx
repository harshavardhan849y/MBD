import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Globe2 } from "lucide-react";

import { getSharedChat } from "@/lib/storage";
import { cn, formatTimestamp } from "@/lib/utils";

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
    <main className="relative min-h-screen overflow-hidden px-3 pb-3 pt-16 sm:px-5 sm:pb-5 sm:pt-20">
      <div className="orb orb-a left-[-5rem] top-12 h-40 w-40 opacity-60" />
      <div className="orb orb-b bottom-0 right-[-2rem] h-44 w-44 opacity-55" />

      <div className="mx-auto max-w-[1100px]">
        <div className="flex flex-col gap-4 px-1 pt-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="surface-soft inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-muted">
              <Globe2 className="h-4 w-4 text-accent" />
              Shared chat
            </div>
            <h1 className="mt-4 text-[2rem] font-semibold text-main sm:text-[2.3rem]">{sharedChat.title}</h1>
            <p className="mt-2 text-sm text-muted">
              {sharedChat.ownerName} · {formatTimestamp(sharedChat.updatedAt)}
            </p>
          </div>

          <Link href="/" className="button-secondary">
            <ArrowLeft className="h-4 w-4" />
            Open MDB
          </Link>
        </div>

        <div className="mx-auto mt-8 max-w-[52rem] space-y-4">
          {sharedChat.messages.map((message) => (
            <article
              key={message.id}
              className={cn(
                "w-full rounded-[1.35rem] px-4 py-4 sm:px-5",
                message.role === "assistant" ? "workspace-assistant-bubble max-w-[48rem]" : "msg-user ml-auto max-w-[42rem]",
              )}
            >
              <p className="text-xs uppercase tracking-[0.24em] opacity-60">
                {message.role === "assistant" ? "MDB" : sharedChat.ownerName}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-7">{message.content}</p>
              <p className="mt-3 text-xs opacity-50">{formatTimestamp(message.createdAt)}</p>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
