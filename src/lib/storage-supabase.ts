import { nanoid } from "nanoid";

import {
  DEFAULT_AI_NAME,
  extractMemoryInsights,
  mergeMemory,
  normaliseChatCategory,
  normaliseChatMode,
  normaliseMood,
} from "@/lib/mdb";
import { createServerSupabaseClient } from "@/lib/supabase-admin";
import type { SupabaseDatabase } from "@/lib/supabase-schema";
import type {
  AuthLimitRecord,
  Chat,
  ChatCategory,
  ChatMode,
  MessageFeedback,
  OtpRecord,
  Session,
  SharedChat,
  Message,
  ModelOption,
  User,
} from "@/lib/types";
import { createChatTitle, normaliseEmail } from "@/lib/utils";

const OTP_REQUEST_WINDOW_MS = 1000 * 60 * 10;
const OTP_REQUEST_COOLDOWN_MS = 1000 * 60;
const OTP_REQUEST_MAX_ATTEMPTS = 3;
const OTP_VERIFY_WINDOW_MS = 1000 * 60 * 10;
const OTP_VERIFY_MAX_FAILURES = 5;
const OTP_VERIFY_BLOCK_MS = 1000 * 60 * 15;

const tables = {
  users: "mdb_users",
  otpRecords: "mdb_otp_records",
  authLimits: "mdb_auth_limits",
  sessions: "mdb_sessions",
  chats: "mdb_chats",
  shares: "mdb_shares",
} as const;

type FilterValue = string | number | boolean | null;
type TableName = keyof SupabaseDatabase["public"]["Tables"];
type TableRow<T extends TableName> = SupabaseDatabase["public"]["Tables"][T]["Row"];

function mapUser(row: TableRow<"mdb_users">): User {
  return {
    id: String(row.id),
    authUserId: typeof row.auth_user_id === "string" && row.auth_user_id.trim() ? row.auth_user_id : null,
    name: typeof row.name === "string" && row.name.trim() ? row.name : "MDB User",
    email: normaliseEmail(String(row.email ?? "")),
    provider: row.provider === "google" || row.provider === "guest" ? row.provider : "email",
    aiName: typeof row.ai_name === "string" && row.ai_name.trim() ? row.ai_name : DEFAULT_AI_NAME,
    memory: Array.isArray(row.memory) ? row.memory.map(String).filter(Boolean).slice(0, 6) : [],
    createdAt: String(row.created_at),
    lastSeenAt: String(row.last_seen_at),
  };
}

function mapOtpRecord(row: TableRow<"mdb_otp_records">): OtpRecord {
  return {
    id: String(row.id),
    email: normaliseEmail(String(row.email ?? "")),
    code: String(row.code ?? ""),
    purpose: row.purpose === "signup" ? "signup" : "login",
    name: typeof row.name === "string" ? row.name : undefined,
    createdAt: String(row.created_at),
    expiresAt: String(row.expires_at),
  };
}

function mapAuthLimitRecord(row: TableRow<"mdb_auth_limits">): AuthLimitRecord {
  return {
    id: String(row.id),
    email: normaliseEmail(String(row.email ?? "")),
    scope: row.scope === "otp_verify" ? "otp_verify" : "otp_request",
    attempts: Number(row.attempts ?? 0),
    windowStartedAt: String(row.window_started_at),
    lastAttemptAt: String(row.last_attempt_at),
    blockedUntil: typeof row.blocked_until === "string" ? row.blocked_until : null,
  };
}

function mapSession(row: TableRow<"mdb_sessions">): Session {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    createdAt: String(row.created_at),
    expiresAt: String(row.expires_at),
  };
}

function mapMessage(row: unknown): Message | null {
  if (!row || typeof row !== "object") {
    return null;
  }

  const raw = row as Record<string, unknown>;
  return {
    id: String(raw.id ?? nanoid(12)),
    role: raw.role === "assistant" ? "assistant" : "user",
    content: typeof raw.content === "string" ? raw.content : "",
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : new Date().toISOString(),
    feedback: raw.feedback === "up" || raw.feedback === "down" ? raw.feedback : null,
  };
}

function isMessage(value: Message | null): value is Message {
  return value !== null;
}

function mapChat(row: TableRow<"mdb_chats">): Chat {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: typeof row.title === "string" && row.title.trim() ? row.title : "New chat",
    category: normaliseChatCategory(row.category),
    mode: normaliseChatMode(row.mode),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    shareId: typeof row.share_id === "string" ? row.share_id : null,
    detectedMood: normaliseMood(row.detected_mood),
    messages: Array.isArray(row.messages) ? row.messages.map(mapMessage).filter(isMessage) : [],
  };
}

function mapSharedChat(row: TableRow<"mdb_shares">): SharedChat {
  return {
    id: String(row.id),
    chatId: String(row.chat_id),
    ownerName: typeof row.owner_name === "string" ? row.owner_name : "MDB User",
    title: typeof row.title === "string" && row.title.trim() ? row.title : "Shared chat",
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    messages: Array.isArray(row.messages) ? row.messages.map(mapMessage).filter(isMessage) : [],
  };
}

function sortChats(chats: Chat[]) {
  return [...chats].sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  );
}

function sortRowsByUpdatedAt<T extends { updated_at?: string | null }>(rows: T[]) {
  return [...rows].sort(
    (left, right) =>
      new Date(String(right.updated_at ?? 0)).getTime() - new Date(String(left.updated_at ?? 0)).getTime(),
  );
}

async function maybeSingle<T extends TableName>(
  table: T,
  filters: Partial<Record<keyof TableRow<T> & string, FilterValue>>,
) {
  const client = createServerSupabaseClient();
  let query = client.from(table).select("*");

  for (const key in filters) {
    const typedKey = key as keyof TableRow<T> & string;
    const value = filters[typedKey];
    if (value === undefined) {
      continue;
    }

    query = value === null ? query.is(typedKey as never, null) : query.eq(typedKey as never, value as never);
  }

  const { data, error } = await query.maybeSingle();
  if (error) {
    throw error;
  }

  return (data as TableRow<T> | null) ?? null;
}

async function deleteWhere<T extends TableName>(
  table: T,
  filters: Partial<Record<keyof TableRow<T> & string, FilterValue>>,
) {
  const client = createServerSupabaseClient();
  let query = client.from(table).delete();

  for (const key in filters) {
    const typedKey = key as keyof TableRow<T> & string;
    const value = filters[typedKey];
    if (value === undefined) {
      continue;
    }

    query = value === null ? query.is(typedKey as never, null) : query.eq(typedKey as never, value as never);
  }

  const { error } = await query;
  if (error) {
    throw error;
  }
}

async function pruneExpiredOtpRecords(email?: string) {
  const client = createServerSupabaseClient();
  let query = client.from(tables.otpRecords).delete().lt("expires_at", new Date().toISOString());

  if (email) {
    query = query.eq("email", email);
  }

  const { error } = await query;
  if (error) {
    throw error;
  }
}

async function pruneAuthLimits(email?: string) {
  const client = createServerSupabaseClient();
  const { data, error } = await client.from(tables.authLimits).select("*");

  if (error) {
    throw error;
  }

  const now = Date.now();
  const rows = (data ?? []) as TableRow<"mdb_auth_limits">[];

  for (const row of rows) {
    const record = mapAuthLimitRecord(row);

    if (email && record.email !== email) {
      continue;
    }

    const windowStartedAt = new Date(record.windowStartedAt).getTime();
    const blockedUntil = record.blockedUntil ? new Date(record.blockedUntil).getTime() : null;

    if (blockedUntil && blockedUntil > now) {
      continue;
    }

    if (blockedUntil && blockedUntil <= now) {
      const { error: updateError } = await client
        .from(tables.authLimits)
        .update({
          blocked_until: null,
          attempts: 0,
          window_started_at: new Date(now).toISOString(),
          last_attempt_at: new Date(now).toISOString(),
        } as never)
        .eq("id", record.id);

      if (updateError) {
        throw updateError;
      }
      continue;
    }

    const windowMs = record.scope === "otp_request" ? OTP_REQUEST_WINDOW_MS : OTP_VERIFY_WINDOW_MS;
    if (now - windowStartedAt > windowMs) {
      const { error: deleteError } = await client.from(tables.authLimits).delete().eq("id", record.id);
      if (deleteError) {
        throw deleteError;
      }
    }
  }
}

async function upsertUserRow(user: User) {
  const client = createServerSupabaseClient();
  const { error } = await client.from(tables.users).upsert(
    {
      id: user.id,
      auth_user_id: user.authUserId ?? null,
      name: user.name,
      email: user.email,
      provider: user.provider,
      ai_name: user.aiName,
      memory: user.memory,
      created_at: user.createdAt,
      last_seen_at: user.lastSeenAt,
    },
    { onConflict: "id" },
  );

  if (error) {
    throw error;
  }
}

export async function findUserByEmail(email: string) {
  const safeEmail = normaliseEmail(email);
  const row = await maybeSingle(tables.users, { email: safeEmail });
  return row ? mapUser(row) : null;
}

export async function findUserByAuthUserId(authUserId: string) {
  const safeAuthUserId = authUserId.trim();
  if (!safeAuthUserId) {
    return null;
  }

  const row = await maybeSingle(tables.users, { auth_user_id: safeAuthUserId });
  return row ? mapUser(row) : null;
}

export async function findUserById(userId: string) {
  const row = await maybeSingle(tables.users, { id: userId });
  return row ? mapUser(row) : null;
}

export async function createUser(input: {
  email: string;
  name: string;
  provider?: User["provider"];
  aiName?: string;
  authUserId?: string | null;
}) {
  const email = normaliseEmail(input.email);
  const existing =
    (input.authUserId ? await findUserByAuthUserId(input.authUserId) : null) ?? (await findUserByEmail(email));

  if (existing) {
    if (
      existing.authUserId !== (input.authUserId?.trim() || null) ||
      existing.email !== email ||
      existing.provider !== (input.provider ?? existing.provider)
    ) {
      return updateUserProfile(existing.id, {
        email,
        provider: input.provider ?? existing.provider,
        authUserId: input.authUserId?.trim() || null,
      });
    }

    return existing;
  }

  const user: User = {
    id: nanoid(12),
    authUserId: input.authUserId?.trim() || null,
    name: input.name.trim(),
    email,
    provider: input.provider ?? "email",
    aiName: input.aiName?.trim() || DEFAULT_AI_NAME,
    memory: [],
    createdAt: new Date().toISOString(),
    lastSeenAt: new Date().toISOString(),
  };

  await upsertUserRow(user);
  return user;
}

export async function createGuestUser() {
  const guestNumber = Math.floor(Math.random() * 900 + 100);
  return createUser({
    email: `guest-${nanoid(8)}@mdb.local`,
    name: `Guest ${guestNumber}`,
    provider: "guest",
    aiName: DEFAULT_AI_NAME,
  });
}

export async function updateUserProfile(
  userId: string,
  input: {
    name?: string;
    aiName?: string;
    dob?: string;
    location?: string;
    occupation?: string;
    bio?: string;
    memory?: string[];
    memoryEnabled?: boolean;
    customApiKey?: string;
    geminiApiKey?: string;
    openaiApiKey?: string;
    customModels?: ModelOption[];
    email?: string;
    provider?: User["provider"];
    authUserId?: string | null;
  },
) {
  const user = await findUserById(userId);

  if (!user) {
    return null;
  }

  const updatedUser: User = {
    ...user,
    name: typeof input.name === "string" && input.name.trim() ? input.name.trim() : user.name,
    email: typeof input.email === "string" && input.email.trim() ? normaliseEmail(input.email) : user.email,
    provider:
      input.provider === "email" || input.provider === "google" || input.provider === "guest"
        ? input.provider
        : user.provider,
    authUserId: input.authUserId !== undefined ? input.authUserId?.trim() || null : user.authUserId ?? null,
    aiName: typeof input.aiName === "string" ? input.aiName.trim() || DEFAULT_AI_NAME : user.aiName,
    dob: typeof input.dob === "string" ? input.dob.trim() : user.dob,
    location: typeof input.location === "string" ? input.location.trim() : user.location,
    occupation: typeof input.occupation === "string" ? input.occupation.trim() : user.occupation,
    bio: typeof input.bio === "string" ? input.bio.trim() : user.bio,
    memory: Array.isArray(input.memory) ? input.memory.map((entry) => entry.trim()).filter(Boolean).slice(0, 6) : user.memory,
    memoryEnabled: typeof input.memoryEnabled === "boolean" ? input.memoryEnabled : user.memoryEnabled,
    customApiKey: typeof input.customApiKey === "string" ? input.customApiKey.trim() : user.customApiKey,
    geminiApiKey: typeof input.geminiApiKey === "string" ? input.geminiApiKey.trim() : user.geminiApiKey,
    openaiApiKey: typeof input.openaiApiKey === "string" ? input.openaiApiKey.trim() : user.openaiApiKey,
    customModels: Array.isArray(input.customModels) ? input.customModels : user.customModels,
    lastSeenAt: new Date().toISOString(),
  };

  await upsertUserRow(updatedUser);
  return updatedUser;
}

export async function updateUserMemoryFromMessage(userId: string, message: string) {
  const additions = extractMemoryInsights(message);

  if (!additions.length) {
    return findUserById(userId);
  }

  const user = await findUserById(userId);
  if (!user) {
    return null;
  }

  return updateUserProfile(userId, {
    memory: mergeMemory(user.memory ?? [], additions),
  });
}

export async function storeOtpRequest(input: { email: string; purpose: OtpRecord["purpose"]; name?: string }) {
  const email = normaliseEmail(input.email);
  await pruneExpiredOtpRecords();
  await deleteWhere(tables.otpRecords, { email });

  const record: OtpRecord = {
    id: nanoid(12),
    email,
    code: `${Math.floor(100000 + Math.random() * 900000)}`,
    purpose: input.purpose,
    name: input.name?.trim() || undefined,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 1000 * 60 * 10).toISOString(),
  };

  const client = createServerSupabaseClient();
  const { error } = await client.from(tables.otpRecords).insert({
    id: record.id,
    email: record.email,
    code: record.code,
    purpose: record.purpose,
    name: record.name ?? null,
    created_at: record.createdAt,
    expires_at: record.expiresAt,
  });

  if (error) {
    throw error;
  }

  return record;
}

export async function getOtpRequestThrottle(emailInput: string) {
  const email = normaliseEmail(emailInput);
  await pruneAuthLimits(email);
  const row = await maybeSingle(tables.authLimits, { email, scope: "otp_request" });

  if (!row) {
    return { allowed: true as const, retryAfterSeconds: 0 };
  }

  const record = mapAuthLimitRecord(row);
  const now = Date.now();
  const lastAttemptAt = new Date(record.lastAttemptAt).getTime();
  const windowStartedAt = new Date(record.windowStartedAt).getTime();
  const cooldownRemainingMs = OTP_REQUEST_COOLDOWN_MS - (now - lastAttemptAt);

  if (cooldownRemainingMs > 0) {
    return {
      allowed: false as const,
      retryAfterSeconds: Math.ceil(cooldownRemainingMs / 1000),
      reason: "cooldown" as const,
    };
  }

  if (now - windowStartedAt <= OTP_REQUEST_WINDOW_MS && record.attempts >= OTP_REQUEST_MAX_ATTEMPTS) {
    return {
      allowed: false as const,
      retryAfterSeconds: Math.ceil((OTP_REQUEST_WINDOW_MS - (now - windowStartedAt)) / 1000),
      reason: "window_limit" as const,
    };
  }

  return { allowed: true as const, retryAfterSeconds: 0 };
}

export async function registerOtpRequestAttempt(emailInput: string) {
  const email = normaliseEmail(emailInput);
  await pruneAuthLimits(email);
  const now = new Date();
  const existing = await maybeSingle(tables.authLimits, { email, scope: "otp_request" });
  const client = createServerSupabaseClient();

  if (!existing) {
    const { error } = await client.from(tables.authLimits).insert({
      id: nanoid(12),
      email,
      scope: "otp_request",
      attempts: 1,
      window_started_at: now.toISOString(),
      last_attempt_at: now.toISOString(),
      blocked_until: null,
    });
    if (error) {
      throw error;
    }
    return;
  }

  const record = mapAuthLimitRecord(existing);
  const windowStartedAt = new Date(record.windowStartedAt).getTime();
  const shouldResetWindow = Date.now() - windowStartedAt > OTP_REQUEST_WINDOW_MS;

  const { error } = await client
    .from(tables.authLimits)
    .update({
      attempts: shouldResetWindow ? 1 : record.attempts + 1,
      window_started_at: shouldResetWindow ? now.toISOString() : record.windowStartedAt,
      last_attempt_at: now.toISOString(),
    } as never)
    .eq("id", record.id);

  if (error) {
    throw error;
  }
}

export async function consumeOtp(input: { email: string; code: string; purpose: OtpRecord["purpose"] }) {
  const email = normaliseEmail(input.email);
  const safeCode = input.code.trim();

  await pruneExpiredOtpRecords();
  const row = await maybeSingle(tables.otpRecords, { email, code: safeCode, purpose: input.purpose });

  if (!row) {
    return null;
  }

  await deleteWhere(tables.otpRecords, { id: String(row.id) });
  return mapOtpRecord(row);
}

export async function getOtpVerificationThrottle(emailInput: string) {
  const email = normaliseEmail(emailInput);
  await pruneAuthLimits(email);
  const row = await maybeSingle(tables.authLimits, { email, scope: "otp_verify" });

  if (!row) {
    return { allowed: true as const, retryAfterSeconds: 0 };
  }

  const record = mapAuthLimitRecord(row);
  const now = Date.now();
  const blockedUntil = record.blockedUntil ? new Date(record.blockedUntil).getTime() : null;

  if (blockedUntil && blockedUntil > now) {
    return {
      allowed: false as const,
      retryAfterSeconds: Math.ceil((blockedUntil - now) / 1000),
      reason: "blocked" as const,
    };
  }

  return { allowed: true as const, retryAfterSeconds: 0 };
}

export async function registerOtpVerificationFailure(emailInput: string) {
  const email = normaliseEmail(emailInput);
  await pruneAuthLimits(email);
  const now = new Date();
  const existing = await maybeSingle(tables.authLimits, { email, scope: "otp_verify" });
  const client = createServerSupabaseClient();

  if (!existing) {
    const { error } = await client.from(tables.authLimits).insert({
      id: nanoid(12),
      email,
      scope: "otp_verify",
      attempts: 1,
      window_started_at: now.toISOString(),
      last_attempt_at: now.toISOString(),
      blocked_until: null,
    });
    if (error) {
      throw error;
    }
    return {
      blocked: false,
      retryAfterSeconds: 0,
      attemptsRemaining: OTP_VERIFY_MAX_FAILURES - 1,
    };
  }

  const record = mapAuthLimitRecord(existing);
  const nowMs = now.getTime();
  const windowStartedAt = new Date(record.windowStartedAt).getTime();
  const shouldResetWindow = nowMs - windowStartedAt > OTP_VERIFY_WINDOW_MS;
  const nextAttempts = shouldResetWindow ? 1 : record.attempts + 1;
  const blocked = nextAttempts >= OTP_VERIFY_MAX_FAILURES;

  const { error } = await client
    .from(tables.authLimits)
    .update({
      attempts: nextAttempts,
      window_started_at: shouldResetWindow ? now.toISOString() : record.windowStartedAt,
      last_attempt_at: now.toISOString(),
      blocked_until: blocked ? new Date(nowMs + OTP_VERIFY_BLOCK_MS).toISOString() : null,
    } as never)
    .eq("id", record.id);

  if (error) {
    throw error;
  }

  return {
    blocked,
    retryAfterSeconds: blocked ? Math.ceil(OTP_VERIFY_BLOCK_MS / 1000) : 0,
    attemptsRemaining: blocked ? 0 : Math.max(0, OTP_VERIFY_MAX_FAILURES - nextAttempts),
  };
}

export async function clearOtpVerificationFailures(emailInput: string) {
  const email = normaliseEmail(emailInput);
  await deleteWhere(tables.authLimits, { email, scope: "otp_verify" });
}

export async function createSession(userId: string) {
  const session: Session = {
    id: nanoid(24),
    userId,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString(),
  };

  const client = createServerSupabaseClient();
  const { error } = await client.from(tables.sessions).insert({
    id: session.id,
    user_id: session.userId,
    created_at: session.createdAt,
    expires_at: session.expiresAt,
  });

  if (error) {
    throw error;
  }

  const user = await findUserById(userId);
  if (user) {
    await updateUserProfile(userId, { name: user.name });
  }

  return session;
}

export async function deleteSession(sessionId: string) {
  await deleteWhere(tables.sessions, { id: sessionId });
}

export async function getUserBySessionId(sessionId: string) {
  const client = createServerSupabaseClient();
  const now = new Date().toISOString();
  const { error: cleanupError } = await client.from(tables.sessions).delete().lt("expires_at", now);
  if (cleanupError) {
    throw cleanupError;
  }

  const sessionRow = await maybeSingle(tables.sessions, { id: sessionId });
  if (!sessionRow) {
    return null;
  }

  const session = mapSession(sessionRow);
  const user = await findUserById(session.userId);

  if (!user) {
    return null;
  }

  return updateUserProfile(user.id, { name: user.name });
}

export async function getChatsForUser(userId: string) {
  const client = createServerSupabaseClient();
  const { data, error } = await client.from(tables.chats).select("*").eq("user_id", userId);

  if (error) {
    throw error;
  }

  return sortChats(sortRowsByUpdatedAt((data ?? []) as TableRow<"mdb_chats">[]).map(mapChat));
}

export async function getChatForUser(chatId: string, userId: string) {
  const row = await maybeSingle(tables.chats, { id: chatId, user_id: userId });
  return row ? mapChat(row) : null;
}

export async function upsertChat(input: {
  chatId?: string | null;
  userId: string;
  title?: string;
  category?: ChatCategory;
  mode: ChatMode;
  detectedMood?: Chat["detectedMood"];
  isPinned?: boolean;
  folderId?: string | null;
  messages: Chat["messages"];
}) {
  const existing = input.chatId ? await getChatForUser(input.chatId, input.userId) : null;
  const timestamp = new Date().toISOString();

  const chat: Chat = existing
    ? {
        ...existing,
        title: input.title?.trim() || existing.title,
        category: input.category ?? existing.category ?? "general",
        mode: input.mode,
        detectedMood: input.detectedMood ?? existing.detectedMood ?? null,
        isPinned: input.isPinned !== undefined ? input.isPinned : existing.isPinned ?? false,
        folderId: input.folderId !== undefined ? input.folderId : existing.folderId ?? null,
        messages: input.messages,
        updatedAt: timestamp,
      }
    : {
        id: nanoid(12),
        userId: input.userId,
        title: input.title?.trim() || createChatTitle(input.messages[0]?.content ?? ""),
        category: input.category ?? "general",
        mode: input.mode,
        createdAt: timestamp,
        updatedAt: timestamp,
        shareId: null,
        detectedMood: input.detectedMood ?? null,
        isPinned: input.isPinned ?? false,
        folderId: input.folderId ?? null,
        messages: input.messages,
      };

  const client = createServerSupabaseClient();
  const { error } = await client.from(tables.chats).upsert(
    {
      id: chat.id,
      user_id: chat.userId,
      title: chat.title,
      category: chat.category,
      mode: chat.mode,
      created_at: chat.createdAt,
      updated_at: chat.updatedAt,
      share_id: chat.shareId,
      detected_mood: chat.detectedMood,
      messages: chat.messages,
    },
    { onConflict: "id" },
  );

  if (error) {
    throw error;
  }

  if (chat.shareId) {
    const { error: shareError } = await client
      .from(tables.shares)
      .update({
        title: chat.title,
        updated_at: chat.updatedAt,
        messages: chat.messages,
      } as never)
      .eq("id", chat.shareId);

    if (shareError) {
      throw shareError;
    }
  }

  return chat;
}

export async function deleteChatForUser(chatId: string, userId: string) {
  const chat = await getChatForUser(chatId, userId);

  if (!chat) {
    return;
  }

  await deleteWhere(tables.chats, { id: chatId, user_id: userId });

  if (chat.shareId) {
    await deleteWhere(tables.shares, { id: chat.shareId });
  }
}

export async function updateChatPreferences(input: {
  chatId: string;
  userId: string;
  mode?: ChatMode;
  category?: ChatCategory;
  title?: string;
}) {
  const chat = await getChatForUser(input.chatId, input.userId);

  if (!chat) {
    return null;
  }

  return upsertChat({
    chatId: chat.id,
    userId: chat.userId,
    title: input.title ?? chat.title,
    category: input.category ?? chat.category,
    mode: input.mode ?? chat.mode,
    detectedMood: chat.detectedMood,
    messages: chat.messages,
  });
}

export async function shareChatForUser(chatId: string, userId: string, ownerName: string) {
  const chat = await getChatForUser(chatId, userId);

  if (!chat) {
    return null;
  }

  const timestamp = new Date().toISOString();
  const shareId = chat.shareId ?? nanoid(10);
  const sharedChat: SharedChat = {
    id: shareId,
    chatId: chat.id,
    ownerName,
    title: chat.title,
    createdAt: timestamp,
    updatedAt: timestamp,
    messages: chat.messages,
  };

  const client = createServerSupabaseClient();
  const { error: shareError } = await client.from(tables.shares).upsert(
    {
      id: sharedChat.id,
      chat_id: sharedChat.chatId,
      owner_name: sharedChat.ownerName,
      title: sharedChat.title,
      created_at: sharedChat.createdAt,
      updated_at: sharedChat.updatedAt,
      messages: sharedChat.messages,
    },
    { onConflict: "id" },
  );

  if (shareError) {
    throw shareError;
  }

  const { error: chatError } = await client
    .from(tables.chats)
    .update({ share_id: shareId, updated_at: timestamp } as never)
    .eq("id", chat.id)
    .eq("user_id", userId);

  if (chatError) {
    throw chatError;
  }

  return sharedChat;
}

export async function getSharedChat(shareId: string) {
  const row = await maybeSingle(tables.shares, { id: shareId });
  return row ? mapSharedChat(row) : null;
}

export async function setMessageFeedback(input: {
  chatId: string;
  userId: string;
  messageId: string;
  feedback: MessageFeedback | null;
}) {
  const chat = await getChatForUser(input.chatId, input.userId);

  if (!chat) {
    return null;
  }

  return upsertChat({
    chatId: chat.id,
    userId: chat.userId,
    title: chat.title,
    category: chat.category,
    mode: chat.mode,
    detectedMood: chat.detectedMood,
    messages: chat.messages.map((message) =>
      message.id === input.messageId ? { ...message, feedback: input.feedback } : message,
    ),
  });
}

export async function getUserFolders(userId: string): Promise<import("./types").ChatFolder[]> {
  const client = createServerSupabaseClient();
  const { data, error } = await (client
    .from("mdb_folders" as any)
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: true }) as any);

  if (error) return [];
  return ((data as any[]) || []).map((row: any) => ({
    id: row.id,
    userId: row.user_id,
    name: row.name,
    color: row.color,
    icon: row.icon,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function createFolder(userId: string, name: string, color = "#6366F1"): Promise<import("./types").ChatFolder> {
  const client = createServerSupabaseClient();
  const id = nanoid(12);
  const now = new Date().toISOString();

  const { data, error } = await (client
    .from("mdb_folders" as any)
    .insert({
      id,
      user_id: userId,
      name,
      color,
      created_at: now,
      updated_at: now,
    })
    .select()
    .single() as any);

  if (error) throw error;
  const row = data as any;
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    color: row.color,
    icon: row.icon,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function deleteFolder(userId: string, folderId: string): Promise<boolean> {
  const client = createServerSupabaseClient();
  const { error } = await client
    .from("mdb_folders")
    .delete()
    .eq("id", folderId)
    .eq("user_id", userId);

  return !error;
}
