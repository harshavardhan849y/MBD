export type AuthMode = "login" | "signup";
export type AuthProvider = "email" | "guest" | "google";
export type ChatMode = "calm" | "productivity" | "coding" | "general";
export type ChatCategory = "general" | "work" | "personal" | "study";
export type MoodTag = "overwhelmed" | "low" | "focused" | "curious" | "neutral";
export type MessageRole = "user" | "assistant";
export type MessageFeedback = "up" | "down";

export interface User {
  id: string;
  authUserId?: string | null;
  name: string;
  email: string;
  provider: AuthProvider;
  aiName: string;
  memory: string[];
  createdAt: string;
  lastSeenAt: string;
}

export interface OtpRecord {
  id: string;
  email: string;
  code: string;
  purpose: AuthMode;
  name?: string;
  createdAt: string;
  expiresAt: string;
}

export interface AuthLimitRecord {
  id: string;
  email: string;
  scope: "otp_request" | "otp_verify";
  attempts: number;
  windowStartedAt: string;
  lastAttemptAt: string;
  blockedUntil?: string | null;
}

export interface Session {
  id: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  feedback?: MessageFeedback | null;
}

export interface Chat {
  id: string;
  userId: string;
  title: string;
  category: ChatCategory;
  mode: ChatMode;
  createdAt: string;
  updatedAt: string;
  shareId: string | null;
  detectedMood: MoodTag | null;
  messages: Message[];
}

export interface SharedChat {
  id: string;
  chatId: string;
  ownerName: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: Message[];
}

export interface Database {
  users: User[];
  otpRecords: OtpRecord[];
  authLimits: AuthLimitRecord[];
  sessions: Session[];
  chats: Chat[];
  shares: SharedChat[];
}
