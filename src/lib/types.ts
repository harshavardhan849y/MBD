export type AuthMode = "login" | "signup";
export type AuthProvider = "email" | "guest" | "google";
export type ChatMode = "calm" | "productivity" | "coding" | "general";
export type ChatCategory = "general" | "work" | "personal" | "study";
export type MoodTag = "overwhelmed" | "low" | "focused" | "curious" | "neutral";
export type MessageRole = "user" | "assistant";
export type MessageFeedback = "up" | "down";

export interface Attachment {
  id: string;
  name: string;
  type: "image" | "file" | "code" | "pdf";
  size: number;
  dataUrl?: string;
  url?: string;
}

export interface Folder {
  id: string;
  name: string;
  icon?: string;
  color?: string;
}

export interface User {
  id: string;
  authUserId?: string | null;
  name: string;
  email: string;
  provider: AuthProvider;
  aiName: string;
  dob?: string;
  location?: string;
  occupation?: string;
  bio?: string;
  memory: string[];
  memoryEnabled?: boolean;
  customApiKey?: string;
  geminiApiKey?: string;
  openaiApiKey?: string;
  customModels?: ModelOption[];
  createdAt: string;
  lastSeenAt: string;
}

export interface Session {
  id: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export type OrchestrationMode = "single" | "compare" | "compare-table" | "synthesis";
export type ModelResponseStatus = "queued" | "streaming" | "completed" | "failed" | "cancelled";

export interface ModelResponseResult {
  id: string;
  model: string;
  provider: string;
  label: string;
  status: ModelResponseStatus;
  content: string;
  latencyMs?: number;
  tokens?: number;
  error?: string;
  retryCount?: number;
  startedAt?: number;
  completedAt?: number;
}

export interface ComparisonRow {
  model: string;
  provider: string;
  keyAnswer: string;
  strength: string;
  weakness: string;
  latencyMs: number;
}

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  feedback?: MessageFeedback | null;
  model?: string;
  latencyMs?: number;
  tokens?: number;
  estimatedCostUsd?: number;
  attachments?: Attachment[];
  sources?: { id: number; title: string; url: string; domain?: string; snippet?: string }[];
  parentMessageId?: string;
  versionCount?: number;
  currentVersionIndex?: number;
  orchestrationMode?: OrchestrationMode;
  multiModelResults?: ModelResponseResult[];
  synthesisContent?: string;
  comparisonMatrix?: ComparisonRow[];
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
  isPinned?: boolean;
  folderId?: string | null;
  tags?: string[];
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

export interface ChatFolder {
  id: string;
  userId: string;
  name: string;
  color?: string;
  icon?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserWorkspace {
  id: string;
  userId: string;
  name: string;
  slug: string;
  icon?: string;
  isDefault?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ModelStatus = "connected" | "testing" | "disabled" | "error";

export interface ModelCapabilities {
  text: boolean;
  vision: boolean;
  tools: boolean;
  streaming: boolean;
}

export interface ModelOption {
  id?: string;
  value: string;
  label: string;
  provider: string;
  description: string;
  contextWindow?: string;
  badge?: string;
  isFree?: boolean;
  taskHint?: string;
  status?: ModelStatus;
  capabilities?: ModelCapabilities;
  isDefaultExample?: boolean;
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
  scope: string;
  attempts: number;
  windowStartedAt: string;
  lastAttemptAt: string;
  blockedUntil?: string | null;
}

export interface Database {
  users: User[];
  otpRecords: OtpRecord[];
  authLimits: AuthLimitRecord[];
  sessions: Session[];
  chats: Chat[];
  shares: SharedChat[];
  folders?: Folder[];
}