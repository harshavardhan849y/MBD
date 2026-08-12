import OpenAI from "openai";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || "http://localhost:3000";
const apiKey = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY;
const baseURL = process.env.OPENROUTER_BASE_URL || process.env.OPENAI_BASE_URL || "https://openrouter.ai/api/v1";

export const openRouterClient = apiKey
  ? new OpenAI({
      apiKey,
      baseURL,
      timeout: 45000,
      defaultHeaders: {
        "HTTP-Referer": siteUrl,
        "X-Title": "MDB Chat",
      },
    })
  : null;

export function getConfiguredModel(defaultModel = "openai/gpt-4o-mini") {
  return process.env.OPENROUTER_MODEL || process.env.OPENAI_MODEL || defaultModel;
}
