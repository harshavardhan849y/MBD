import OpenAI from "openai";

import type { ChatMode, Message, MoodTag } from "@/lib/types";

const client = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

function modeInstruction(mode: ChatMode) {
  switch (mode) {
    case "calm":
      return "Prioritize reassurance, emotional clarity, and gentle pacing. Reduce overwhelm first.";
    case "productivity":
      return "Be structured, practical, and decisive. Give plans, priorities, and realistic next steps.";
    case "coding":
      return "Think like a strong engineer. Explain root causes, tradeoffs, and clean implementation paths.";
    case "general":
    default:
      return "Be versatile, warm, and natural. Balance empathy with useful insight.";
  }
}

function moodInstruction(mood: MoodTag | null) {
  switch (mood) {
    case "overwhelmed":
      return "The user may be overwhelmed. Start with calm reassurance and keep the response simple.";
    case "low":
      return "The user may be emotionally low. Stay gentle, validating, and avoid sounding cold or clinical.";
    case "focused":
      return "The user seems ready for action. Keep the response concise, organized, and energizing.";
    case "curious":
      return "The user is in learning mode. Explain clearly and naturally, without sounding textbook-heavy.";
    case "neutral":
    default:
      return "Use balanced pacing and a natural human tone.";
  }
}

function actionInstruction(action: "default" | "regenerate" | "shorter" | "detailed") {
  switch (action) {
    case "regenerate":
      return "Give a fresh alternative answer to the user's latest need. Do not repeat the exact same phrasing.";
    case "shorter":
      return "Rewrite the answer more briefly. Keep the warmth and the key advice, but remove fluff.";
    case "detailed":
      return "Rewrite the answer with more depth, structure, and practical detail.";
    case "default":
    default:
      return "Answer the user naturally and helpfully.";
  }
}

function buildSystemPrompt(input: {
  userName: string;
  aiName: string;
  mode: ChatMode;
  mood: MoodTag | null;
  memory: string[];
  action: "default" | "regenerate" | "shorter" | "detailed";
}) {
  const memoryLine = input.memory.length
    ? `Useful ongoing context about ${input.userName}: ${input.memory.join("; ")}. Reference it only when it genuinely helps.`
    : `There is no saved long-term memory yet for ${input.userName}.`;

  return `
You are ${input.aiName}, a clean, thoughtful, multilingual AI companion.
You understand and respond naturally in the user's language, including mixed-language messages.
The user's name is ${input.userName}.
${modeInstruction(input.mode)}
${moodInstruction(input.mood)}
${memoryLine}
${actionInstruction(input.action)}
Priorities:
- Sound like a real person, not a template bot.
- Be emotionally aware without being overly dramatic.
- If the user sounds stressed, start with empathy, then move to useful help.
- Keep replies human, grounded, and easy to follow.
- Default to crisp responses: usually 2-4 short paragraphs or 3-5 bullets unless the user asks for depth.
- If referencing memory, do it lightly and naturally.
- Vary your phrasing so you do not sound repetitive turn after turn.
- Avoid unsafe certainty in medical, legal, or financial topics.
- Use formatting only when it improves clarity.
`.trim();
}

function localFallback(input: {
  message: string;
  mode: ChatMode;
  mood: MoodTag | null;
  aiName: string;
  action: "default" | "regenerate" | "shorter" | "detailed";
  memory: string[];
}) {
  const lowered = input.message.toLowerCase();
  const emotionalCue =
    /(sad|stress|stressed|anxious|anxiety|overwhelmed|upset|hurt|alone|tired)/.test(lowered);

  const opener =
    input.mode === "productivity"
      ? "Let us turn this into a clear plan."
      : input.mode === "coding"
        ? "Let us break the problem down cleanly."
        : input.mode === "calm"
          ? "Let us slow this down together."
          : emotionalCue || input.mood === "overwhelmed" || input.mood === "low"
            ? "I am with you in this."
            : "I am here and paying attention.";

  const support = emotionalCue
    ? "What you are feeling makes sense, and we can take this one step at a time."
    : input.mode === "productivity"
      ? "We can keep this practical and focused."
      : input.mode === "coding"
        ? "I can help with debugging, architecture, or code explanations."
        : "You can keep speaking naturally, and I will stay with the context.";

  const memoryHint = input.memory.length ? `I remember: ${input.memory.slice(0, 2).join("; ")}.` : "";
  const actionTail =
    input.action === "shorter"
      ? "Here is the short version."
      : input.action === "detailed"
        ? "Here is a more detailed version."
        : input.action === "regenerate"
          ? "Here is a different way I would respond."
          : "";

  return `${opener}\n\n${support} ${memoryHint} ${actionTail}`.trim();
}

function buildTask(input: {
  userName: string;
  aiName: string;
  messages: Message[];
  action: "default" | "regenerate" | "shorter" | "detailed";
  previousAssistantReply?: string;
}) {
  const transcript = input.messages
    .map((message) => `${message.role === "assistant" ? input.aiName : input.userName}: ${message.content}`)
    .join("\n\n");

  return input.action === "default"
    ? transcript
    : [
        `Conversation so far:\n${transcript}`,
        input.previousAssistantReply ? `Previous assistant reply:\n${input.previousAssistantReply}` : "",
        `Task: ${actionInstruction(input.action)}`,
      ]
        .filter(Boolean)
        .join("\n\n");
}

export function isAiConfigured() {
  return Boolean(process.env.OPENAI_API_KEY);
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
}) {
  const action = input.action ?? "default";
  const latestUserMessage = input.messages.at(-1)?.content ?? "";

  if (!client) {
    return localFallback({
      message: latestUserMessage,
      mode: input.mode,
      mood: input.mood,
      aiName: input.aiName,
      action,
      memory: input.memory,
    });
  }

  try {
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
      instructions: buildSystemPrompt({
        userName: input.userName,
        aiName: input.aiName,
        mode: input.mode,
        mood: input.mood,
        memory: input.memory,
        action,
      }),
      input: buildTask({
        userName: input.userName,
        aiName: input.aiName,
        messages: input.messages,
        action,
        previousAssistantReply: input.previousAssistantReply,
      }),
    });

    const output = response.output_text?.trim();
    if (output) {
      return output;
    }
  } catch (error) {
    console.error("[MDB AI]", error);
  }

  return localFallback({
    message: latestUserMessage,
    mode: input.mode,
    mood: input.mood,
    aiName: input.aiName,
    action,
    memory: input.memory,
  });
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
  },
  onChunk: (chunk: string) => void | Promise<void>,
) {
  const action = input.action ?? "default";
  const latestUserMessage = input.messages.at(-1)?.content ?? "";
  const fallback = localFallback({
    message: latestUserMessage,
    mode: input.mode,
    mood: input.mood,
    aiName: input.aiName,
    action,
    memory: input.memory,
  });

  if (!client) {
    for (const chunk of fallback.match(/.{1,28}(\s|$)/g) ?? [fallback]) {
      await onChunk(chunk);
    }
    return fallback;
  }

  try {
    const stream = client.responses.stream({
      model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
      instructions: buildSystemPrompt({
        userName: input.userName,
        aiName: input.aiName,
        mode: input.mode,
        mood: input.mood,
        memory: input.memory,
        action,
      }),
      input: buildTask({
        userName: input.userName,
        aiName: input.aiName,
        messages: input.messages,
        action,
        previousAssistantReply: input.previousAssistantReply,
      }),
    });

    let fullText = "";

    for await (const event of stream) {
      if (event.type !== "response.output_text.delta" || !event.delta) {
        continue;
      }

      fullText += event.delta;
      await onChunk(event.delta);
    }

    const finalResponse = await stream.finalResponse();
    const finalText = finalResponse.output_text?.trim() || fullText.trim();

    if (finalText) {
      return finalText;
    }
  } catch (error) {
    console.error("[MDB AI STREAM]", error);
  }

  for (const chunk of fallback.match(/.{1,28}(\s|$)/g) ?? [fallback]) {
    await onChunk(chunk);
  }
  return fallback;
}
