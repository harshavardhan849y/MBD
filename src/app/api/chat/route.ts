import { NextResponse } from "next/server";
import { nanoid } from "nanoid";

import { getCurrentUser } from "@/lib/auth";
import { generateAssistantReply, generateAssistantReplyStream } from "@/lib/ai";
import { detectMoodFromText, isChatCategory, isChatMode } from "@/lib/mdb";
import { getChatForUser, setMessageFeedback, updateUserMemoryFromMessage, upsertChat } from "@/lib/storage";
import type { ChatCategory, ChatMode, Message, MessageFeedback } from "@/lib/types";
import { createChatTitle } from "@/lib/utils";

function toSse(event: string, data: unknown) {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "Please log in to chat with MDB." }, { status: 401 });
    }

    const body = (await request.json()) as {
      chatId?: string | null;
      message?: string;
      mode?: ChatMode;
      category?: ChatCategory;
      action?: "send" | "regenerate" | "shorter" | "detailed" | "feedback";
      messageId?: string;
      feedback?: MessageFeedback | null;
    };

    const action = body.action ?? "send";
    const safeMessage = body.message?.trim() ?? "";
    const requestedChat = body.chatId ? await getChatForUser(body.chatId, user.id) : null;
    const mode = isChatMode(body.mode) ? body.mode : requestedChat?.mode ?? "general";
    const category = isChatCategory(body.category) ? body.category : requestedChat?.category ?? "general";

    if (body.chatId && !requestedChat) {
      return NextResponse.json({ error: "That chat could not be found." }, { status: 404 });
    }

    if (action === "feedback") {
      if (!requestedChat || !body.messageId) {
        return NextResponse.json({ error: "A chat and assistant message are required." }, { status: 400 });
      }

      const chat = await setMessageFeedback({
        chatId: requestedChat.id,
        userId: user.id,
        messageId: body.messageId,
        feedback: body.feedback === "up" || body.feedback === "down" ? body.feedback : null,
      });

      if (!chat) {
        return NextResponse.json({ error: "MDB could not save that feedback." }, { status: 404 });
      }

      return NextResponse.json({ chat, user });
    }

    if (action === "send") {
      if (!safeMessage) {
        return NextResponse.json({ error: "Please enter a message for MDB." }, { status: 400 });
      }

      const encoder = new TextEncoder();

      const stream = new ReadableStream({
        async start(controller) {
          try {
            const userMessage: Message = {
              id: nanoid(12),
              role: "user",
              content: safeMessage,
              createdAt: new Date().toISOString(),
            };

            const detectedMood = detectMoodFromText(safeMessage);
            const updatedUser = (await updateUserMemoryFromMessage(user.id, safeMessage)) ?? user;
            const conversation = [...(requestedChat?.messages ?? []), userMessage];

            const assistantReply = await generateAssistantReplyStream(
              {
                userName: updatedUser.name,
                aiName: updatedUser.aiName,
                mode,
                mood: detectedMood,
                memory: updatedUser.memory,
                messages: conversation,
                action: "default",
              },
              async (chunk) => {
                controller.enqueue(encoder.encode(toSse("chunk", { text: chunk })));
              },
            );

            const assistantMessage: Message = {
              id: nanoid(12),
              role: "assistant",
              content: assistantReply,
              createdAt: new Date().toISOString(),
              feedback: null,
            };

            const chat = await upsertChat({
              chatId: requestedChat?.id ?? null,
              userId: user.id,
              category,
              mode,
              detectedMood,
              title: requestedChat?.title || createChatTitle(safeMessage),
              messages: [...conversation, assistantMessage],
            });

            controller.enqueue(encoder.encode(toSse("done", { chat, user: updatedUser })));
          } catch (streamError) {
            console.error("[MDB chat stream]", streamError);
            controller.enqueue(
              encoder.encode(toSse("error", { error: "MDB could not answer right now." })),
            );
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    if (!requestedChat) {
      return NextResponse.json({ error: "That chat could not be found." }, { status: 404 });
    }

    const lastAssistant = [...requestedChat.messages].reverse().find((message) => message.role === "assistant") ?? null;
    const lastUser = [...requestedChat.messages].reverse().find((message) => message.role === "user") ?? null;

    if (!lastUser) {
      return NextResponse.json({ error: "MDB needs a user message before it can rewrite a reply." }, { status: 400 });
    }

    const baseMessages =
      requestedChat.messages.at(-1)?.role === "assistant"
        ? requestedChat.messages.slice(0, -1)
        : requestedChat.messages;

    const assistantReply = await generateAssistantReply({
      userName: user.name,
      aiName: user.aiName,
      mode,
      mood: requestedChat.detectedMood ?? detectMoodFromText(lastUser.content),
      memory: user.memory,
      messages: baseMessages,
      action,
      previousAssistantReply: lastAssistant?.content,
    });

    const assistantMessage: Message = lastAssistant && requestedChat.messages.at(-1)?.id === lastAssistant.id
      ? {
          ...lastAssistant,
          content: assistantReply,
          createdAt: new Date().toISOString(),
          feedback: null,
        }
      : {
          id: nanoid(12),
          role: "assistant",
          content: assistantReply,
          createdAt: new Date().toISOString(),
          feedback: null,
        };

    const messages =
      requestedChat.messages.at(-1)?.id === lastAssistant?.id
        ? [...requestedChat.messages.slice(0, -1), assistantMessage]
        : [...requestedChat.messages, assistantMessage];

    const chat = await upsertChat({
      chatId: requestedChat.id,
      userId: user.id,
      category,
      mode,
      detectedMood: requestedChat.detectedMood ?? detectMoodFromText(lastUser.content),
      title: requestedChat.title,
      messages,
    });

    return NextResponse.json({ chat, user });
  } catch (error) {
    console.error("[MDB chat]", error);
    return NextResponse.json({ error: "MDB could not answer right now." }, { status: 500 });
  }
}
