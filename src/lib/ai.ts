import OpenAI from "openai";
import type { ChatMode, Message, MoodTag } from "@/lib/types";

const apiKey = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY || "";
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://mdb-ai.app";
const siteName = "MBD AI Companion";

export const openRouterClient = apiKey
  ? new OpenAI({
      baseURL: process.env.OPENROUTER_API_KEY ? "https://openrouter.ai/api/v1" : undefined,
      apiKey,
      defaultHeaders: {
        "HTTP-Referer": siteUrl,
        "X-Title": siteName,
      },
      maxRetries: 2, // Automatic SDK retry for transient network errors & rate limits
      timeout: 45000,
    })
  : null;

/**
 * Dynamic AI Client resolver: returns a client initialized with the user's custom API key
 * if provided, or falls back to the server's default OpenRouter client.
 */
export function getAiClient(userApiKey?: string): OpenAI | null {
  if (userApiKey && userApiKey.trim()) {
    const isBaseOpenRouter = userApiKey.startsWith("sk-or-");
    return new OpenAI({
      baseURL: isBaseOpenRouter ? "https://openrouter.ai/api/v1" : undefined,
      apiKey: userApiKey.trim(),
      defaultHeaders: isBaseOpenRouter
        ? {
            "HTTP-Referer": siteUrl,
            "X-Title": siteName,
          }
        : undefined,
      maxRetries: 2,
      timeout: 45000,
    });
  }
  return openRouterClient;
}

export const DEFAULT_MODEL = "meta-llama/llama-3.3-70b-instruct:free";

export function isAiConfigured(): boolean {
  return Boolean(openRouterClient);
}

/** Sanitizes input strings to prevent prompt-injection attacks when constructing system prompts */
function sanitizePromptText(text: string): string {
  return text
    .replace(/[\r\n]+/g, " ") // Flatten linebreaks in names/facts
    .replace(/<\|.*?\|>/g, "") // Strip special model control tokens
    .trim();
}

function modeInstruction(mode: ChatMode): string {
  switch (mode) {
    case "calm":
      return "Prioritize reassurance, emotional clarity, and gentle pacing. Reduce overwhelm first.";
    case "productivity":
      return "Be structured, practical, and decisive. Provide clear plans, bullet points, and actionable next steps.";
    case "coding":
      return "Act as an expert senior software engineer. Provide clean, self-contained code snippets with clear explanations, root cause analysis, and tradeoffs.";
    case "general":
    default:
      return "Be versatile, warm, and natural. Balance empathy with practical insight.";
  }
}

function moodInstruction(mood: MoodTag | null): string {
  switch (mood) {
    case "overwhelmed":
      return "The user may be feeling overwhelmed. Start with calm reassurance and keep the response simple and step-by-step.";
    case "low":
      return "The user may be feeling emotionally low. Stay gentle, validating, and empathetic without sounding clinical.";
    case "focused":
      return "The user is ready for quick action. Keep responses concise, organized, and direct.";
    case "curious":
      return "The user is exploring and learning. Explain concepts clearly and engagingly.";
    case "neutral":
    default:
      return "Maintain a natural, balanced human tone.";
  }
}

function actionInstruction(action: "default" | "regenerate" | "shorter" | "detailed"): string {
  switch (action) {
    case "regenerate":
      return "Provide a fresh alternative answer to the user's latest request with distinct wording.";
    case "shorter":
      return "Rewrite the answer concisely, keeping key advice and formatting while removing fluff.";
    case "detailed":
      return "Expand the answer with additional depth, structured breakdowns, and practical guidance.";
    case "default":
    default:
      return "Respond naturally and helpfully.";
  }
}

export function buildSystemPrompt(input: {
  userName: string;
  aiName: string;
  mode: ChatMode;
  mood: MoodTag | null;
  memory: string[];
  action?: "default" | "regenerate" | "shorter" | "detailed";
  searchSources?: { title: string; url: string; domain: string; snippet: string }[];
}): string {
  const safeUserName = sanitizePromptText(input.userName || "User");
  const safeAiName = sanitizePromptText(input.aiName || "MDB");
  const safeMemory = input.memory
    .map(sanitizePromptText)
    .filter(Boolean)
    .slice(0, 6);

  const memoryLine = safeMemory.length
    ? `Useful ongoing context about ${safeUserName}: ${safeMemory.join("; ")}. Reference it subtly when relevant.`
    : `No saved long-term memory yet for ${safeUserName}.`;

  const searchLine = input.searchSources && input.searchSources.length > 0
    ? `Real-Time Web Search Context:\n${input.searchSources.map((s, idx) => `[Source ${idx + 1}: ${s.domain}] (${s.title}): ${s.snippet}`).join("\n")}\nUse these web sources to provide accurate, up-to-date information.`
    : "";

  return `
You are ${safeAiName}, an intelligent, empathetic, multilingual AI companion.
You understand and respond fluently in the user's language (including mixed languages like Hinglish, Spanish, etc.).
The user's name is ${safeUserName}.

Guidelines:
- ${modeInstruction(input.mode)}
- ${moodInstruction(input.mood)}
- ${memoryLine}
- ${actionInstruction(input.action ?? "default")}
${searchLine ? `- ${searchLine}` : ""}

Formatting & Tone:
- Sound human, grounded, and clear.
- Use clean Markdown formatting (bolding, lists, code blocks with language tags) when helpful.
- For code, provide clean, idiomatic, self-contained implementations.
- Avoid artificial filler or repetitive turn-based pleasantries.
`.trim();
}

function buildMessages(input: {
  userName: string;
  aiName: string;
  mode: ChatMode;
  mood: MoodTag | null;
  memory: string[];
  action?: "default" | "regenerate" | "shorter" | "detailed";
  messages: Message[];
  previousAssistantReply?: string;
  searchSources?: { title: string; url: string; domain: string; snippet: string }[];
}): OpenAI.Chat.Completions.ChatCompletionMessageParam[] {
  const systemPrompt = buildSystemPrompt(input);
  const history: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = input.messages.map((msg) => {
    if (msg.role === "user" && msg.attachments && msg.attachments.some((a) => a.type === "image")) {
      const imageParts = msg.attachments
        .filter((a) => a.type === "image" && (a.url || a.dataUrl))
        .map((a) => ({
          type: "image_url" as const,
          image_url: { url: a.url || a.dataUrl || "" },
        }));

      return {
        role: "user" as const,
        content: [{ type: "text" as const, text: msg.content }, ...imageParts],
      };
    }

    return {
      role: msg.role === "assistant" ? "assistant" : "user",
      content: msg.content,
    };
  });

  if (input.action && input.action !== "default" && input.previousAssistantReply) {
    history.push({ role: "assistant", content: input.previousAssistantReply });
    history.push({ role: "user", content: actionInstruction(input.action) });
  }

  return [{ role: "system", content: systemPrompt }, ...history];
}

function localFallback(input: {
  message: string;
  mode: ChatMode;
  mood: MoodTag | null;
  aiName: string;
}): string {
  const lowered = input.message.toLowerCase();
  const isEmotional = /(sad|stress|anxious|overwhelmed|upset|hurt|tired|depressed)/.test(lowered);

  const opener = input.mode === "productivity"
    ? "Let's turn this into an organized execution plan."
    : input.mode === "coding"
    ? "Let me help you analyze and solve this problem step-by-step."
    : input.mode === "calm"
    ? "Let's take a moment to break this down calmly together."
    : isEmotional
    ? "I hear you, and I'm right here with you."
    : "I'm ready to help.";

  return `${opener}\n\nI am currently running in offline preview mode. Connect your OpenRouter API key in \`.env.local\` to unlock live AI responses across all models.`;
}

export async function generateAssistantReply(input: {
  userName: string;
  aiName: string;
  mode: ChatMode;
  mood: MoodTag | null;
  memory: string[];
  messages: Message[];
  action?: "default" | "regenerate" | "shorter" | "detailed";
  previousAssistantReply?: string;
  model?: string;
  signal?: AbortSignal;
  searchSources?: { title: string; url: string; domain: string; snippet: string }[];
}): Promise<string> {
  const latestMessage = input.messages.at(-1)?.content ?? "";

  if (!openRouterClient) {
    return localFallback({ message: latestMessage, mode: input.mode, mood: input.mood, aiName: input.aiName });
  }

  let attempts = 0;
  const maxAttempts = 2;

  while (attempts < maxAttempts) {
    try {
      attempts++;
      const response = await openRouterClient.chat.completions.create(
        {
          model: input.model ?? DEFAULT_MODEL,
          messages: buildMessages(input),
          temperature: 0.7,
        },
        { signal: input.signal }
      );

      return response.choices[0]?.message?.content?.trim() || localFallback({ message: latestMessage, mode: input.mode, mood: input.mood, aiName: input.aiName });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") throw err;
      if (attempts >= maxAttempts) {
        console.error(`[OpenRouter Error after ${attempts} attempts]`, err);
        return localFallback({ message: latestMessage, mode: input.mode, mood: input.mood, aiName: input.aiName });
      }
      // Wait 1s before retry
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  return localFallback({ message: latestMessage, mode: input.mode, mood: input.mood, aiName: input.aiName });
}

export async function generateAssistantReplyStream(
  input: {
    userName: string;
    aiName: string;
    mode: ChatMode;
    mood: MoodTag | null;
    memory: string[];
    messages: Message[];
    action?: "default" | "regenerate" | "shorter" | "detailed";
    previousAssistantReply?: string;
    model?: string;
    signal?: AbortSignal;
    searchSources?: { title: string; url: string; domain: string; snippet: string }[];
    customApiKey?: string;
  },
  onChunk: (chunk: string) => void | Promise<void>
): Promise<string> {
  const latestMessage = input.messages.at(-1)?.content ?? "";
  const fallback = localFallback({ message: latestMessage, mode: input.mode, mood: input.mood, aiName: input.aiName });

  const primaryClient = getAiClient(input.customApiKey);
  if (!primaryClient) {
    const parts = fallback.match(/.{1,30}(\s|$)/g) ?? [fallback];
    for (const part of parts) {
      await onChunk(part);
    }
    return fallback;
  }

  let attempts = 0;
  const maxAttempts = 2;

  // Try custom user key first, fallback to server key if user key encounters error
  const clientsToTry = [primaryClient];
  if (input.customApiKey && openRouterClient && primaryClient !== openRouterClient) {
    clientsToTry.push(openRouterClient);
  }

  for (const client of clientsToTry) {
    attempts = 0;
    while (attempts < maxAttempts) {
      try {
        attempts++;
        const stream = await client.chat.completions.create(
          {
            model: input.model ?? DEFAULT_MODEL,
            messages: buildMessages(input),
            stream: true,
            temperature: 0.7,
          },
          { signal: input.signal }
        );

        let fullText = "";
        for await (const chunk of stream) {
          const delta = chunk.choices[0]?.delta?.content;
          if (delta) {
            fullText += delta;
            await onChunk(delta);
          }
        }
        return fullText.trim() || fallback;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") throw err;
        if (attempts >= maxAttempts && client === clientsToTry[clientsToTry.length - 1]) {
          console.error(`[OpenRouter Stream Error after ${attempts} attempts]`, err);
          const parts = fallback.match(/.{1,30}(\s|$)/g) ?? [fallback];
          for (const part of parts) {
            await onChunk(part);
          }
          return fallback;
        }
        // Wait 1s before retry
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
  }

  return fallback;
}