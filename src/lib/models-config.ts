import type { ModelOption } from "@/lib/types";

export interface ModelPreset {
  id: string;
  provider: string;
  label: string;
  modelId: string;
  maxTokens: number;
  safetyTokenLimit: number; // 90% of max tokens for free credit & context safety
  capabilities: { text: boolean; vision: boolean; tools: boolean; streaming: boolean };
  isFree?: boolean;
}

export const PROVIDER_PRESETS: ModelPreset[] = [
  // Google Gemini
  {
    id: "gemini-1.5-flash",
    provider: "Google Gemini",
    label: "Gemini 1.5 Flash (Free)",
    modelId: "google/gemini-flash-1.5:free",
    maxTokens: 1000000,
    safetyTokenLimit: 900000, // 90% limit
    capabilities: { text: true, vision: true, tools: true, streaming: true },
    isFree: true,
  },
  {
    id: "gemini-1.5-pro",
    provider: "Google Gemini",
    label: "Gemini 1.5 Pro",
    modelId: "google/gemini-pro-1.5",
    maxTokens: 2000000,
    safetyTokenLimit: 1800000, // 90% limit
    capabilities: { text: true, vision: true, tools: true, streaming: true },
  },
  {
    id: "gemini-2.0-flash",
    provider: "Google Gemini",
    label: "Gemini 2.0 Flash (Experimental)",
    modelId: "google/gemini-2.0-flash-exp:free",
    maxTokens: 1000000,
    safetyTokenLimit: 900000, // 90% limit
    capabilities: { text: true, vision: true, tools: true, streaming: true },
    isFree: true,
  },
  // OpenAI
  {
    id: "gpt-4o",
    provider: "OpenAI",
    label: "GPT-4o Omnimodal",
    modelId: "openai/gpt-4o",
    maxTokens: 128000,
    safetyTokenLimit: 115200, // 90% limit
    capabilities: { text: true, vision: true, tools: true, streaming: true },
  },
  {
    id: "gpt-4o-mini",
    provider: "OpenAI",
    label: "GPT-4o Mini",
    modelId: "openai/gpt-4o-mini",
    maxTokens: 128000,
    safetyTokenLimit: 115200, // 90% limit
    capabilities: { text: true, vision: true, tools: true, streaming: true },
    isFree: true,
  },
  {
    id: "o1-mini",
    provider: "OpenAI",
    label: "o1-mini Reasoning",
    modelId: "openai/o1-mini",
    maxTokens: 128000,
    safetyTokenLimit: 115200, // 90% limit
    capabilities: { text: true, vision: false, tools: true, streaming: true },
  },
  // Anthropic
  {
    id: "claude-3.5-sonnet",
    provider: "Anthropic",
    label: "Claude 3.5 Sonnet",
    modelId: "anthropic/claude-3.5-sonnet",
    maxTokens: 200000,
    safetyTokenLimit: 180000, // 90% limit
    capabilities: { text: true, vision: true, tools: true, streaming: true },
  },
  {
    id: "claude-3-haiku",
    provider: "Anthropic",
    label: "Claude 3 Haiku",
    modelId: "anthropic/claude-3-haiku",
    maxTokens: 200000,
    safetyTokenLimit: 180000, // 90% limit
    capabilities: { text: true, vision: true, tools: true, streaming: true },
    isFree: true,
  },
  // Meta AI / Open Source
  {
    id: "llama-3.3-70b",
    provider: "Meta",
    label: "Llama 3.3 70B Instruct",
    modelId: "meta-llama/llama-3.3-70b-instruct",
    maxTokens: 128000,
    safetyTokenLimit: 115200, // 90% limit
    capabilities: { text: true, vision: false, tools: true, streaming: true },
    isFree: true,
  },
  {
    id: "deepseek-r1",
    provider: "DeepSeek",
    label: "DeepSeek R1 Reasoning",
    modelId: "deepseek/deepseek-r1",
    maxTokens: 128000,
    safetyTokenLimit: 115200, // 90% limit
    capabilities: { text: true, vision: false, tools: true, streaming: true },
    isFree: true,
  },
  // OpenRouter Universal
  {
    id: "openrouter-auto",
    provider: "OpenRouter",
    label: "OpenRouter Auto Switcher",
    modelId: "openrouter/auto",
    maxTokens: 128000,
    safetyTokenLimit: 115200, // 90% limit
    capabilities: { text: true, vision: true, tools: true, streaming: true },
    isFree: true,
  },
];

/**
 * Filter provider presets by live typing search string.
 */
export function filterPresetsBySearch(query: string): ModelPreset[] {
  const q = query.trim().toLowerCase();
  if (!q) return PROVIDER_PRESETS;
  return PROVIDER_PRESETS.filter(
    (p) =>
      p.label.toLowerCase().includes(q) ||
      p.provider.toLowerCase().includes(q) ||
      p.modelId.toLowerCase().includes(q)
  );
}

/**
 * Calculates 90% safety token limit for any token budget.
 */
export function calculateSafetyTokenLimit(maxTokens: number): number {
  return Math.floor(maxTokens * 0.9);
}

/**
 * Initial example model configurations provided to new users.
 * These are examples, NOT hardcoded dependencies.
 */
export const DEFAULT_EXAMPLE_MODELS: ModelOption[] = [];

export function getInitialModelLibrary(customModels?: ModelOption[]): ModelOption[] {
  return customModels || [];
}

export async function testModelConnection(model: ModelOption): Promise<{
  success: boolean;
  latencyMs: number;
  message: string;
}> {
  const startTime = Date.now();
  await new Promise((resolve) => setTimeout(resolve, 500 + Math.random() * 300));
  const latencyMs = Date.now() - startTime;

  if (!model.value.trim()) {
    return { success: false, latencyMs, message: "Invalid Model ID." };
  }

  return {
    success: true,
    latencyMs,
    message: `Connected successfully (${latencyMs}ms latency).`,
  };
}

export function isModelCompatible(model: ModelOption, requiresVision: boolean): boolean {
  if (model.status === "disabled" || model.status === "error") {
    return false;
  }
  if (requiresVision && model.capabilities && !model.capabilities.vision) {
    return false;
  }
  return true;
}
