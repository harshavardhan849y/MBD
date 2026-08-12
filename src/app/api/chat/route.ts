import { NextResponse } from "next/server";
import { nanoid } from "nanoid";

import { getCurrentUser } from "@/lib/session";
import { generateAssistantReply, generateAssistantReplyStream, DEFAULT_MODEL } from "@/lib/ai";
import { detectMoodFromText, isChatCategory, isChatMode } from "@/lib/mdb";
import { getChatForUser, setMessageFeedback, updateUserMemoryFromMessage, upsertChat } from "@/lib/storage";
import type { Chat, Message } from "@/lib/types";
import { createChatTitle } from "@/lib/utils";

import {
  buildSynthesizerPrompt,
  generateComparisonMatrix,
  validateModelOrchestration,
} from "@/lib/orchestrator";
import { performWebSearch, requiresWebSearch } from "@/lib/search";
import type { ModelResponseResult, OrchestrationMode } from "@/lib/types";

export const maxDuration = 60;

const GUEST_COOKIE = "mdb_guest_msgs";
const GUEST_MESSAGE_LIMIT = 10;
const GUEST_COOKIE_MAX_AGE = 60 * 60 * 24;

function toSse(event: string, data: unknown) {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function getGuestCount(request: Request): number {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const match = cookieHeader.match(new RegExp(`${GUEST_COOKIE}=(\\d+)`));
  return match ? parseInt(match[1], 10) : 0;
}

function guestCountCookie(count: number) {
  return `${GUEST_COOKIE}=${count}; Path=/; Max-Age=${GUEST_COOKIE_MAX_AGE}; SameSite=Lax; HttpOnly`;
}

function isAbortError(error: unknown): error is { name: "AbortError" } {
  return typeof error === "object" && error !== null && "name" in error && error.name === "AbortError";
}

function getString(value: unknown) {
  return typeof value === "string" ? value : "";
}

function isMessage(value: unknown): value is Message {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<Message>;
  return (
    typeof candidate.id === "string" &&
    (candidate.role === "user" || candidate.role === "assistant") &&
    typeof candidate.content === "string" &&
    typeof candidate.createdAt === "string"
  );
}

// ---------- RATE LIMITING STORES & HELPERS ----------
interface RateLimitRecord {
  count: number;
  resetAt: number;
}

const userRateLimitStore = new Map<string, RateLimitRecord>();
const ipRateLimitStore = new Map<string, RateLimitRecord>();
const multiModelRateLimitStore = new Map<string, RateLimitRecord>();

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip") || "127.0.0.1";
}

function checkRateLimit(
  store: Map<string, RateLimitRecord>,
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const record = store.get(key);

  if (!record || now > record.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (record.count >= maxRequests) {
    return { allowed: false, retryAfterSeconds: Math.ceil((record.resetAt - now) / 1000) };
  }

  record.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    const isGuest = !user;
    const clientIp = getClientIp(request);
    const signal = request.signal;

    // Rate Limiting Checks
    if (isGuest) {
      // IP-based throttling for guests (max 15 messages per 15 minutes per IP)
      const ipCheck = checkRateLimit(ipRateLimitStore, `guest:${clientIp}`, 15, 15 * 60 * 1000);
      if (!ipCheck.allowed) {
        return NextResponse.json(
          { error: `Guest message limit exceeded for this IP. Please wait ${ipCheck.retryAfterSeconds} seconds or sign in.` },
          { status: 429 }
        );
      }
    } else {
      // Per-user rate limiting (max 20 messages per minute per user)
      const userCheck = checkRateLimit(userRateLimitStore, `user:${user.id}`, 20, 60 * 1000);
      if (!userCheck.allowed) {
        return NextResponse.json(
          { error: `Too many requests. Please wait ${userCheck.retryAfterSeconds} seconds before sending more messages.` },
          { status: 429 }
        );
      }
    }

    const body = (await request.json()) as Record<string, unknown>;
    const action = getString(body.action) || "send";
    const model = typeof body.model === "string" && body.model.trim() ? body.model : DEFAULT_MODEL;

    // ---------- GUEST PATH ----------
    if (isGuest) {
      if (action === "feedback") {
        return NextResponse.json({ error: "Sign in to save feedback on replies." }, { status: 401 });
      }

      const guestCount = getGuestCount(request);
      if (guestCount >= GUEST_MESSAGE_LIMIT) {
        return NextResponse.json(
          { error: "You've reached the free message limit. Sign in to keep chatting.", limitReached: true },
          { status: 403 }
        );
      }

      const safeMessage = getString(body.message).trim();
      const mode = isChatMode(body.mode) ? body.mode : "general";
      const priorMessages = Array.isArray(body.guestMessages) ? body.guestMessages.filter(isMessage) : [];

      if (action === "send") {
        if (!safeMessage) {
          return NextResponse.json({ error: "Please enter a message for MDB." }, { status: 400 });
        }

        const userMessage: Message = { id: nanoid(12), role: "user", content: safeMessage, createdAt: new Date().toISOString() };
        const conversation = [...priorMessages, userMessage];

        const encoder = new TextEncoder();
        const stream = new ReadableStream({
          async start(controller) {
            let partialReply = "";
            try {
              partialReply = await generateAssistantReplyStream(
                {
                  userName: "there",
                  aiName: "MDB",
                  mode,
                  mood: detectMoodFromText(safeMessage),
                  memory: [],
                  messages: conversation,
                  action: "default",
                  signal,
                  model,
                },
                async (chunk) => {
                  controller.enqueue(encoder.encode(toSse("chunk", { text: chunk })));
                }
              );

              const assistantMessage: Message = {
                id: nanoid(12),
                role: "assistant",
                content: partialReply,
                createdAt: new Date().toISOString(),
                feedback: null,
                model,
              };
              controller.enqueue(
                encoder.encode(
                  toSse("done", {
                    messages: [...conversation, assistantMessage],
                    remaining: GUEST_MESSAGE_LIMIT - (guestCount + 1),
                  })
                )
              );
            } catch (error: unknown) {
              if (!isAbortError(error)) {
                controller.enqueue(encoder.encode(toSse("error", { error: "MDB could not answer right now." })));
              }
            } finally {
              controller.close();
            }
          },
        });

        return new Response(stream, {
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "Set-Cookie": guestCountCookie(guestCount + 1),
          },
        });
      }

      // Guest regenerate/shorter/detailed
      const lastAssistant = [...priorMessages].reverse().find((m) => m.role === "assistant") ?? null;
      const lastUser = [...priorMessages].reverse().find((m) => m.role === "user") ?? null;
      if (!lastUser) {
        return NextResponse.json({ error: "Needs a message before it can rewrite a reply." }, { status: 400 });
      }

      const baseMessages = priorMessages.at(-1)?.role === "assistant" ? priorMessages.slice(0, -1) : priorMessages;
      const assistantReply = await generateAssistantReply({
        userName: "there",
        aiName: "MDB",
        mode,
        mood: detectMoodFromText(lastUser.content),
        memory: [],
        messages: baseMessages,
        action: action as "regenerate" | "shorter" | "detailed",
        previousAssistantReply: lastAssistant?.content,
        signal,
        model,
      });

      const assistantMessage: Message = {
        id: lastAssistant?.id ?? nanoid(12),
        role: "assistant",
        content: assistantReply,
        createdAt: new Date().toISOString(),
        feedback: null,
        model,
      };
      const messages = priorMessages.at(-1)?.role === "assistant"
        ? [...priorMessages.slice(0, -1), assistantMessage]
        : [...priorMessages, assistantMessage];

      return NextResponse.json(
        { messages, remaining: GUEST_MESSAGE_LIMIT - (guestCount + 1) },
        { headers: { "Set-Cookie": guestCountCookie(guestCount + 1) } }
      );
    }

    // ---------- LOGGED-IN PATH ----------
    const safeMessage = getString(body.message).trim();
    const requestedChat = typeof body.chatId === "string" ? await getChatForUser(body.chatId, user.id) : null;
    const mode = isChatMode(body.mode) ? body.mode : requestedChat?.mode ?? "general";
    const category = isChatCategory(body.category) ? body.category : requestedChat?.category ?? "general";

    if (body.chatId && !requestedChat) {
      return NextResponse.json({ error: "That chat could not be found." }, { status: 404 });
    }

    if (action === "pin") {
      if (!requestedChat) return NextResponse.json({ error: "Chat required." }, { status: 400 });
      const nextPinned = !requestedChat.isPinned;
      const chat = await upsertChat({
        ...requestedChat,
        chatId: requestedChat.id,
        isPinned: nextPinned,
      });
      return NextResponse.json({ chat, user });
    }

    if (action === "rename") {
      const newTitle = getString(body.title).trim();
      if (!requestedChat || !newTitle) return NextResponse.json({ error: "Chat and valid title required." }, { status: 400 });
      const chat = await upsertChat({
        ...requestedChat,
        chatId: requestedChat.id,
        title: newTitle,
      });
      return NextResponse.json({ chat, user });
    }

    if (action === "duplicate") {
      if (!requestedChat) return NextResponse.json({ error: "Chat required." }, { status: 400 });
      const duplicatedChat = await upsertChat({
        chatId: null,
        userId: user.id,
        category: requestedChat.category,
        mode: requestedChat.mode,
        detectedMood: requestedChat.detectedMood,
        title: `Copy of ${requestedChat.title}`,
        messages: requestedChat.messages.map((m) => ({ ...m, id: nanoid(12) })),
      });
      return NextResponse.json({ chat: duplicatedChat, user });
    }

    if (action === "feedback") {
      const messageId = getString(body.messageId);
      if (!requestedChat || !messageId) {
        return NextResponse.json({ error: "Chat and assistant message required." }, { status: 400 });
      }
      const chat = await setMessageFeedback({
        chatId: requestedChat.id,
        userId: user.id,
        messageId,
        feedback: body.feedback === "up" || body.feedback === "down" ? body.feedback : null,
      });
      return chat ? NextResponse.json({ chat, user }) : NextResponse.json({ error: "Could not save feedback." }, { status: 404 });
    }

    if (action === "send") {
      const attachments = Array.isArray(body.attachments) ? body.attachments : undefined;
      if (!safeMessage && (!attachments || attachments.length === 0)) {
        return NextResponse.json({ error: "Please enter a message or upload an attachment." }, { status: 400 });
      }

      const orchestrationMode: OrchestrationMode =
        body.orchestrationMode === "compare" ||
        body.orchestrationMode === "compare-table" ||
        body.orchestrationMode === "synthesis"
          ? body.orchestrationMode
          : "single";

      const selectedModels: string[] = Array.isArray(body.selectedModels)
        ? (body.selectedModels as string[]).filter((m) => typeof m === "string" && m.trim().length > 0)
        : [model];

      // Server-side strict validation: MAX 5 MODELS PER ORCHESTRATION
      const validation = validateModelOrchestration(selectedModels);
      if (!validation.valid) {
        return NextResponse.json({ error: validation.error }, { status: 400 });
      }

      // Multi-model Rate Limiting: Max 5 parallel runs per 5 minutes per user
      if (selectedModels.length > 1) {
        const multiCheck = checkRateLimit(multiModelRateLimitStore, `multi:${user.id}`, 5, 5 * 60 * 1000);
        if (!multiCheck.allowed) {
          return NextResponse.json(
            { error: `Multi-model rate limit exceeded. Max 5 parallel model runs per 5 minutes. Try again in ${multiCheck.retryAfterSeconds} seconds.` },
            { status: 429 }
          );
        }
      }

      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          let finalChat: Chat | null = null;
          let finalUser = user;

          const userMessage: Message = {
            id: nanoid(12),
            role: "user",
            content: safeMessage || (attachments ? `[Attached ${attachments.length} file(s)]` : ""),
            createdAt: new Date().toISOString(),
            attachments,
          };
          const conversation = [...(requestedChat?.messages ?? []), userMessage];
          const detectedMood = detectMoodFromText(safeMessage);

          try {
            finalUser = (await updateUserMemoryFromMessage(user.id, safeMessage)) ?? user;

            let searchSources: any[] = [];
            if (requiresWebSearch(safeMessage, mode)) {
              searchSources = await performWebSearch(safeMessage);
            }

            // Single Model Flow
            if (selectedModels.length === 1 && orchestrationMode === "single") {
              let partialReply = "";
              partialReply = await generateAssistantReplyStream(
                {
                  userName: finalUser.name,
                  aiName: finalUser.aiName,
                  mode,
                  mood: detectedMood,
                  memory: finalUser.memory,
                  messages: conversation,
                  action: "default",
                  signal,
                  model: selectedModels[0],
                  searchSources,
                  customApiKey: user.customApiKey || user.openaiApiKey,
                },
                async (chunk) => {
                  controller.enqueue(encoder.encode(toSse("chunk", { text: chunk })));
                }
              );

              if (partialReply) {
                const assistantMessage: Message = {
                  id: nanoid(12),
                  role: "assistant",
                  content: partialReply,
                  createdAt: new Date().toISOString(),
                  feedback: null,
                  model: selectedModels[0],
                  orchestrationMode: "single",
                  sources: searchSources.length > 0 ? searchSources : undefined,
                };
                finalChat = await upsertChat({
                  chatId: requestedChat?.id ?? null,
                  userId: user.id,
                  category,
                  mode,
                  detectedMood,
                  title: requestedChat?.title || createChatTitle(safeMessage),
                  messages: [...conversation, assistantMessage],
                });
                controller.enqueue(encoder.encode(toSse("done", { chat: finalChat, user: finalUser })));
              }
            } else {
              // Multi-Model Parallel Orchestration Flow
              const multiResults: ModelResponseResult[] = selectedModels.map((m) => ({
                id: nanoid(8),
                model: m,
                provider: m.includes("gemini") ? "Google Gemini" : m.includes("gpt") ? "OpenAI" : "OpenRouter",
                label: m.split("/").pop() || m,
                status: "queued",
                content: "",
              }));

              controller.enqueue(encoder.encode(toSse("multi.init", { results: multiResults })));

              // Execute all selected models in parallel (progressive delivery)
              await Promise.allSettled(
                selectedModels.map(async (targetModel, idx) => {
                  const startTime = Date.now();
                  multiResults[idx].status = "streaming";
                  multiResults[idx].startedAt = startTime;
                  controller.enqueue(
                    encoder.encode(
                      toSse("multi.update", {
                        modelId: multiResults[idx].id,
                        status: "streaming",
                      })
                    )
                  );

                  let modelReply = "";
                  try {
                    modelReply = await generateAssistantReplyStream(
                      {
                        userName: finalUser.name,
                        aiName: finalUser.aiName,
                        mode,
                        mood: detectedMood,
                        memory: finalUser.memory,
                        messages: conversation,
                        action: "default",
                        signal,
                        model: targetModel,
                      },
                      async (chunk) => {
                        modelReply += chunk;
                        controller.enqueue(
                          encoder.encode(
                            toSse("multi.chunk", {
                              modelId: multiResults[idx].id,
                              delta: chunk,
                              text: modelReply,
                            })
                          )
                        );
                      }
                    );

                    const duration = Date.now() - startTime;
                    multiResults[idx].status = "completed";
                    multiResults[idx].content = modelReply;
                    multiResults[idx].latencyMs = duration;
                    multiResults[idx].completedAt = Date.now();

                    controller.enqueue(
                      encoder.encode(
                        toSse("multi.completed", {
                          modelId: multiResults[idx].id,
                          content: modelReply,
                          latencyMs: duration,
                        })
                      )
                    );
                  } catch (err: unknown) {
                    multiResults[idx].status = "failed";
                    multiResults[idx].error =
                      err instanceof Error ? err.message : "Model request failed or timed out.";
                    controller.enqueue(
                      encoder.encode(
                        toSse("multi.failed", {
                          modelId: multiResults[idx].id,
                          error: multiResults[idx].error,
                        })
                      )
                    );
                  }
                })
              );

              // Failure isolation: gather all successful results
              const successfulResults = multiResults.filter((r) => r.status === "completed" && r.content.trim().length > 0);

              let synthesisText = "";
              let comparisonMatrix = undefined;

              if (orchestrationMode === "synthesis" && successfulResults.length > 0) {
                controller.enqueue(encoder.encode(toSse("synthesis.started", {})));
                const synthPrompt = buildSynthesizerPrompt(safeMessage, successfulResults);
                try {
                  synthesisText = await generateAssistantReply({
                    userName: finalUser.name,
                    aiName: "MDB Synthesizer",
                    mode,
                    mood: detectedMood,
                    memory: [],
                    messages: [{ id: nanoid(8), role: "user", content: synthPrompt, createdAt: new Date().toISOString() }],
                    action: "default",
                    signal,
                    model: selectedModels[0],
                  });
                  controller.enqueue(encoder.encode(toSse("synthesis.completed", { text: synthesisText })));
                } catch {
                  synthesisText = successfulResults[0].content;
                }
              }

              if (orchestrationMode === "compare-table") {
                comparisonMatrix = generateComparisonMatrix(multiResults);
                controller.enqueue(encoder.encode(toSse("comparison.matrix", { matrix: comparisonMatrix })));
              }

              const primaryContent =
                synthesisText ||
                (successfulResults.length > 0
                  ? `Completed orchestration across ${successfulResults.length} model(s).`
                  : "All requested models encountered provider errors.");

              const assistantMessage: Message = {
                id: nanoid(12),
                role: "assistant",
                content: primaryContent,
                createdAt: new Date().toISOString(),
                feedback: null,
                model: selectedModels.join(", "),
                orchestrationMode,
                multiModelResults: multiResults,
                synthesisContent: synthesisText || undefined,
                comparisonMatrix,
              };

              finalChat = await upsertChat({
                chatId: requestedChat?.id ?? null,
                userId: user.id,
                category,
                mode,
                detectedMood,
                title: requestedChat?.title || createChatTitle(safeMessage),
                messages: [...conversation, assistantMessage],
              });

              controller.enqueue(encoder.encode(toSse("done", { chat: finalChat, user: finalUser })));
            }
          } catch (error: unknown) {
            if (!isAbortError(error)) {
              controller.enqueue(encoder.encode(toSse("error", { error: "MDB could not answer right now." })));
            }
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          "Connection": "keep-alive",
        },
      });
    }

    // Logged-in regenerate/shorter/detailed
    if (!requestedChat) {
      return NextResponse.json({ error: "Start a chat before rewriting the reply." }, { status: 400 });
    }

    const lastAssistant = [...requestedChat.messages].reverse().find((m) => m.role === "assistant") ?? null;
    const lastUser = [...requestedChat.messages].reverse().find((m) => m.role === "user") ?? null;
    if (!lastUser) {
      return NextResponse.json({ error: "Needs a user message to rewrite." }, { status: 400 });
    }

    const baseMessages = requestedChat.messages.at(-1)?.role === "assistant" ? requestedChat.messages.slice(0, -1) : requestedChat.messages;
    const assistantReply = await generateAssistantReply({
      userName: user.name,
      aiName: user.aiName,
      mode,
      mood: requestedChat.detectedMood ?? detectMoodFromText(lastUser.content),
      memory: user.memory,
      messages: baseMessages,
      action: action as "regenerate" | "shorter" | "detailed",
      previousAssistantReply: lastAssistant?.content,
      signal,
      model,
    });

    const assistantMessage: Message = {
      id: lastAssistant && requestedChat.messages.at(-1)?.id === lastAssistant.id ? lastAssistant.id : nanoid(12),
      role: "assistant",
      content: assistantReply,
      createdAt: new Date().toISOString(),
      feedback: null,
      model,
    };
    const messages = requestedChat.messages.at(-1)?.id === lastAssistant?.id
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
    console.error("[MDB chat error]", error);
    return NextResponse.json({ error: "MDB could not answer right now." }, { status: 500 });
  }
}