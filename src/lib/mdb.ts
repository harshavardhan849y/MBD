import type { ChatCategory, ChatMode, MoodTag } from "@/lib/types";

export const DEFAULT_AI_NAME = "MBD AI";

export const chatModeOptions: Array<{
  value: ChatMode;
  label: string;
  hint: string;
  samplePrompt: string;
}> = [
  {
    value: "calm",
    label: "Calm",
    hint: "Grounding support, emotional steadiness, gentle pacing.",
    samplePrompt: "I feel overwhelmed and need help calming my mind.",
  },
  {
    value: "productivity",
    label: "Productivity",
    hint: "Sharper planning, structure, prioritization, and focus.",
    samplePrompt: "Help me plan my day and focus on the right tasks.",
  },
  {
    value: "coding",
    label: "Coding",
    hint: "Clear debugging, system thinking, code help, and tradeoffs.",
    samplePrompt: "Help me debug a feature and explain the cleanest fix.",
  },
  {
    value: "general",
    label: "General",
    hint: "A balanced assistant for everyday thinking and conversation.",
    samplePrompt: "Talk with me naturally and help me think this through.",
  },
];

export const chatCategoryOptions: Array<{ value: ChatCategory; label: string }> = [
  { value: "general", label: "General" },
  { value: "work", label: "Work" },
  { value: "personal", label: "Personal" },
  { value: "study", label: "Study" },
];

const legacyModeMap: Record<string, ChatMode> = {
  supportive: "calm",
  strategic: "productivity",
  reflective: "general",
};

export function isChatMode(value: unknown): value is ChatMode {
  return value === "calm" || value === "productivity" || value === "coding" || value === "general";
}

export function isChatCategory(value: unknown): value is ChatCategory {
  return value === "general" || value === "work" || value === "personal" || value === "study";
}

export function normaliseChatMode(value: unknown): ChatMode {
  if (isChatMode(value)) {
    return value;
  }

  if (typeof value === "string" && legacyModeMap[value]) {
    return legacyModeMap[value];
  }

  return "general";
}

export function normaliseChatCategory(value: unknown): ChatCategory {
  return isChatCategory(value) ? value : "general";
}

export function isMoodTag(value: unknown): value is MoodTag {
  return (
    value === "overwhelmed" ||
    value === "low" ||
    value === "focused" ||
    value === "curious" ||
    value === "neutral"
  );
}

export function normaliseMood(value: unknown): MoodTag | null {
  return isMoodTag(value) ? value : null;
}

export function detectMoodFromText(message: string): MoodTag {
  const lowered = message.toLowerCase();

  if (/(overwhelmed|stressed|stress|panic|anxious|anxiety|too much|burned out|burnout)/.test(lowered)) {
    return "overwhelmed";
  }

  if (/(sad|down|hurt|lonely|empty|tired|exhausted|hopeless|crying)/.test(lowered)) {
    return "low";
  }

  if (/(focus|plan|schedule|deadline|priority|productive|organize|routine|finish)/.test(lowered)) {
    return "focused";
  }

  if (/(how|why|explain|learn|study|understand|what is|teach me)/.test(lowered)) {
    return "curious";
  }

  return "neutral";
}

export function getMoodMeta(mood: MoodTag | null) {
  switch (mood) {
    case "overwhelmed":
      return {
        label: "Overwhelmed",
        description: "MDB will slow down, reassure, and simplify the next step.",
      };
    case "low":
      return {
        label: "Low energy",
        description: "MDB will stay gentler and avoid pushing too hard.",
      };
    case "focused":
      return {
        label: "Focused",
        description: "MDB will lean into structure and momentum.",
      };
    case "curious":
      return {
        label: "Curious",
        description: "MDB will explain clearly and teach more naturally.",
      };
    case "neutral":
    default:
      return {
        label: "Balanced",
        description: "MDB will keep the response steady and natural.",
      };
  }
}

export function getStarterPrompts(mode: ChatMode) {
  switch (mode) {
    case "calm":
      return [
        "I feel stressed and need help slowing my thoughts down.",
        "Please talk to me gently. I have had a heavy day.",
        "Help me handle this situation without spiraling.",
      ];
    case "productivity":
      return [
        "Help me plan my day with realistic priorities.",
        "I keep procrastinating. Give me a simple system for today.",
        "Break this big goal into manageable next steps.",
      ];
    case "coding":
      return [
        "Help me debug this issue and explain the root cause simply.",
        "Design a clean architecture for my feature.",
        "Review my idea and point out risks before I build it.",
      ];
    case "general":
    default:
      return [
        "Talk with me naturally and help me think this through.",
        "Explain something complex in a simple way.",
        "Help me write a kind but clear message.",
      ];
  }
}

const memoryPatterns: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(exam|study|revision|homework|college|class|assignment)\b/i, label: "Exam or study pressure" },
  { pattern: /\b(work|office|manager|deadline|meeting|project|career|job)\b/i, label: "Work and career pressure" },
  { pattern: /\b(family|parents|mother|father|home|relationship|partner)\b/i, label: "Family or relationship concerns" },
  { pattern: /\b(code|coding|bug|debug|developer|react|next\.?js|python|java|project build)\b/i, label: "Coding and technical problem solving" },
  { pattern: /\b(focus|routine|discipline|habit|procrastin)\b/i, label: "Focus, routine, and discipline" },
  { pattern: /\b(sleep|tired|exhausted|rest|energy)\b/i, label: "Sleep and energy struggles" },
  { pattern: /\b(stress|anxiety|anxious|overwhelmed|panic|mental)\b/i, label: "Stress and emotional regulation" },
  { pattern: /\b(language|telugu|hindi|english|translate|multilingual)\b/i, label: "Switching between languages" },
];

export function extractMemoryInsights(message: string) {
  return memoryPatterns
    .filter(({ pattern }) => pattern.test(message))
    .map(({ label }) => label);
}

export function mergeMemory(existing: string[], additions: string[]) {
  const seen = new Set<string>();
  const merged = [...additions, ...existing].filter((entry) => {
    const key = entry.trim();
    if (!key || seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });

  return merged.slice(0, 6);
}
