import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function normaliseEmail(email: string) {
  return email.trim().toLowerCase();
}

export function createChatTitle(message: string) {
  const collapsed = message.replace(/\s+/g, " ").trim();

  if (!collapsed) {
    return "Untitled conversation";
  }

  return collapsed.length > 44 ? `${collapsed.slice(0, 41)}...` : collapsed;
}

export function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function getInitials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function isChatTone(value: unknown): value is "supportive" | "strategic" | "reflective" {
  return value === "supportive" || value === "strategic" || value === "reflective";
}
