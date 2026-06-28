import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { nanoid } from "nanoid";

import {
  DEFAULT_AI_NAME,
  extractMemoryInsights,
  mergeMemory,
  normaliseChatCategory,
  normaliseChatMode,
  normaliseMood,
} from "@/lib/mdb";
import type {
  AuthLimitRecord,
  Chat,
  ChatCategory,
  ChatMode,
  Database,
  MessageFeedback,
  OtpRecord,
  Session,
  SharedChat,
  User,
} from "@/lib/types";
import { createChatTitle, normaliseEmail } from "@/lib/utils";

const dataDirectory = path.join(process.cwd(), "data");
const databasePath = path.join(dataDirectory, "mdb-db.json");

const emptyDatabase: Database = {
  users: [],
  otpRecords: [],
  authLimits: [],
  sessions: [],
  chats: [],
  shares: [],
};

let writeQueue = Promise.resolve();

async function ensureDatabase() {
  await mkdir(dataDirectory, { recursive: true });

  try {
    await readFile(databasePath, "utf8");
  } catch {
    await writeFile(databasePath, JSON.stringify(emptyDatabase, null, 2), "utf8");
  }
}

async function readDatabase() {
  await ensureDatabase();
  const raw = await readFile(databasePath, "utf8");
  const parsed = JSON.parse(raw) as Partial<Database>;
  const rawUsers = Array.isArray(parsed.users) ? parsed.users : [];
  const rawChats = Array.isArray(parsed.chats) ? parsed.chats : [];
  const rawShares = Array.isArray(parsed.shares) ? parsed.shares : [];

  return {
    ...emptyDatabase,
    ...parsed,
    users: rawUsers.map((user) => ({
      ...user,
      authUserId: typeof user.authUserId === "string" && user.authUserId.trim() ? user.authUserId : null,
      aiName: user.aiName?.trim() || DEFAULT_AI_NAME,
      memory: Array.isArray(user.memory) ? user.memory.filter(Boolean).slice(0, 6) : [],
    })),
    otpRecords: parsed.otpRecords ?? [],
    authLimits: Array.isArray(parsed.authLimits) ? parsed.authLimits : [],
    sessions: parsed.sessions ?? [],
    chats: rawChats.map((chat) => ({
      ...chat,
      category: normaliseChatCategory(chat.category),
      mode: normaliseChatMode((chat as Chat & { tone?: string }).mode ?? (chat as Chat & { tone?: string }).tone),
      detectedMood: normaliseMood(chat.detectedMood),
      messages: Array.isArray(chat.messages)
        ? chat.messages.map((message) => ({
            ...message,
            feedback: message.feedback === "up" || message.feedback === "down" ? message.feedback : null,
          }))
        : [],
    })),
    shares: rawShares.map((share) => ({
      ...share,
      messages: Array.isArray(share.messages)
        ? share.messages.map((message) => ({
            ...message,
            feedback: message.feedback === "up" || message.feedback === "down" ? message.feedback : null,
          }))
        : [],
    })),
  } satisfies Database;
}

const OTP_REQUEST_WINDOW_MS = 1000 * 60 * 10;
const OTP_REQUEST_COOLDOWN_MS = 1000 * 60;
const OTP_REQUEST_MAX_ATTEMPTS = 3;
const OTP_VERIFY_WINDOW_MS = 1000 * 60 * 10;
const OTP_VERIFY_MAX_FAILURES = 5;
const OTP_VERIFY_BLOCK_MS = 1000 * 60 * 15;

function getLimitRecord(database: Database, email: string, scope: AuthLimitRecord["scope"]) {
  return database.authLimits.find((record) => record.email === email && record.scope === scope) ?? null;
}

function pruneAuthLimits(database: Database) {
  const now = Date.now();

  database.authLimits = database.authLimits.filter((record) => {
    const windowStartedAt = new Date(record.windowStartedAt).getTime();
    const blockedUntil = record.blockedUntil ? new Date(record.blockedUntil).getTime() : null;

    if (blockedUntil && blockedUntil > now) {
      return true;
    }

    if (blockedUntil && blockedUntil <= now) {
      record.blockedUntil = null;
      record.attempts = 0;
      record.windowStartedAt = new Date(now).toISOString();
      return true;
    }

    if (record.scope === "otp_request") {
      return now - windowStartedAt <= OTP_REQUEST_WINDOW_MS;
    }

    return now - windowStartedAt <= OTP_VERIFY_WINDOW_MS;
  });
}

async function writeDatabase(database: Database) {
  await writeFile(databasePath, JSON.stringify(database, null, 2), "utf8");
}

async function mutateDatabase<T>(mutator: (database: Database) => T | Promise<T>) {
  let result!: T;

  writeQueue = writeQueue.then(async () => {
    const database = await readDatabase();
    result = await mutator(database);
    await writeDatabase(database);
  });

  await writeQueue;
  return result;
}

function sortChats(chats: Chat[]) {
  return [...chats].sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  );
}

export async function findUserByEmail(email: string) {
  const safeEmail = normaliseEmail(email);
  const database = await readDatabase();
  return database.users.find((user) => user.email === safeEmail) ?? null;
}

export async function findUserByAuthUserId(authUserId: string) {
  const safeAuthUserId = authUserId.trim();
  if (!safeAuthUserId) {
    return null;
  }

  const database = await readDatabase();
  return database.users.find((user) => user.authUserId === safeAuthUserId) ?? null;
}

export async function findUserById(userId: string) {
  const database = await readDatabase();
  return database.users.find((user) => user.id === userId) ?? null;
}

export async function createUser(input: {
  email: string;
  name: string;
  provider?: User["provider"];
  aiName?: string;
  authUserId?: string | null;
}) {
  const email = normaliseEmail(input.email);
  const timestamp = new Date().toISOString();

  return mutateDatabase((database) => {
    const existing = database.users.find(
      (user) => user.email === email || (input.authUserId && user.authUserId === input.authUserId),
    );
    if (existing) {
      if (input.authUserId && existing.authUserId !== input.authUserId) {
        existing.authUserId = input.authUserId;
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
      createdAt: timestamp,
      lastSeenAt: timestamp,
    };

    database.users.push(user);
    return user;
  });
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
    memory?: string[];
    email?: string;
    provider?: User["provider"];
    authUserId?: string | null;
  },
) {
  return mutateDatabase((database) => {
    const user = database.users.find((entry) => entry.id === userId);

    if (!user) {
      return null;
    }

    if (typeof input.name === "string" && input.name.trim()) {
      user.name = input.name.trim();
    }

    if (typeof input.aiName === "string") {
      user.aiName = input.aiName.trim() || DEFAULT_AI_NAME;
    }

    if (Array.isArray(input.memory)) {
      user.memory = input.memory.map((entry) => entry.trim()).filter(Boolean).slice(0, 6);
    }

    if (typeof input.email === "string" && input.email.trim()) {
      user.email = normaliseEmail(input.email);
    }

    if (input.provider === "email" || input.provider === "google" || input.provider === "guest") {
      user.provider = input.provider;
    }

    if (input.authUserId !== undefined) {
      user.authUserId = input.authUserId?.trim() || null;
    }

    user.lastSeenAt = new Date().toISOString();
    return user;
  });
}

export async function updateUserMemoryFromMessage(userId: string, message: string) {
  const additions = extractMemoryInsights(message);

  if (!additions.length) {
    return findUserById(userId);
  }

  return mutateDatabase((database) => {
    const user = database.users.find((entry) => entry.id === userId);

    if (!user) {
      return null;
    }

    user.memory = mergeMemory(user.memory ?? [], additions);
    user.lastSeenAt = new Date().toISOString();
    return user;
  });
}

export async function storeOtpRequest(input: { email: string; purpose: OtpRecord["purpose"]; name?: string }) {
  const email = normaliseEmail(input.email);
  const timestamp = new Date();
  const code = `${Math.floor(100000 + Math.random() * 900000)}`;
  const record: OtpRecord = {
    id: nanoid(12),
    email,
    code,
    purpose: input.purpose,
    name: input.name?.trim() || undefined,
    createdAt: timestamp.toISOString(),
    expiresAt: new Date(timestamp.getTime() + 1000 * 60 * 10).toISOString(),
  };

  await mutateDatabase((database) => {
    const now = Date.now();
    database.otpRecords = database.otpRecords.filter(
      (otp) => new Date(otp.expiresAt).getTime() > now && otp.email !== email,
    );
    database.otpRecords.push(record);
  });

  return record;
}

export async function getOtpRequestThrottle(emailInput: string) {
  const email = normaliseEmail(emailInput);

  return mutateDatabase((database) => {
    pruneAuthLimits(database);
    const record = getLimitRecord(database, email, "otp_request");
    const now = Date.now();

    if (!record) {
      return { allowed: true as const, retryAfterSeconds: 0 };
    }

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
  });
}

export async function registerOtpRequestAttempt(emailInput: string) {
  const email = normaliseEmail(emailInput);

  return mutateDatabase((database) => {
    pruneAuthLimits(database);
    const now = new Date();
    const existing = getLimitRecord(database, email, "otp_request");

    if (!existing) {
      database.authLimits.push({
        id: nanoid(12),
        email,
        scope: "otp_request",
        attempts: 1,
        windowStartedAt: now.toISOString(),
        lastAttemptAt: now.toISOString(),
        blockedUntil: null,
      });
      return;
    }

    const windowStartedAt = new Date(existing.windowStartedAt).getTime();
    const shouldResetWindow = Date.now() - windowStartedAt > OTP_REQUEST_WINDOW_MS;

    existing.attempts = shouldResetWindow ? 1 : existing.attempts + 1;
    existing.windowStartedAt = shouldResetWindow ? now.toISOString() : existing.windowStartedAt;
    existing.lastAttemptAt = now.toISOString();
  });
}

export async function consumeOtp(input: { email: string; code: string; purpose: OtpRecord["purpose"] }) {
  const email = normaliseEmail(input.email);
  const safeCode = input.code.trim();

  return mutateDatabase((database) => {
    const now = Date.now();
    database.otpRecords = database.otpRecords.filter(
      (otp) => new Date(otp.expiresAt).getTime() > now,
    );

    const index = database.otpRecords.findIndex(
      (otp) => otp.email === email && otp.code === safeCode && otp.purpose === input.purpose,
    );

    if (index === -1) {
      return null;
    }

    const [record] = database.otpRecords.splice(index, 1);
    return record;
  });
}

export async function getOtpVerificationThrottle(emailInput: string) {
  const email = normaliseEmail(emailInput);

  return mutateDatabase((database) => {
    pruneAuthLimits(database);
    const record = getLimitRecord(database, email, "otp_verify");
    const now = Date.now();

    if (!record) {
      return { allowed: true as const, retryAfterSeconds: 0 };
    }

    const blockedUntil = record.blockedUntil ? new Date(record.blockedUntil).getTime() : null;

    if (blockedUntil && blockedUntil > now) {
      return {
        allowed: false as const,
        retryAfterSeconds: Math.ceil((blockedUntil - now) / 1000),
        reason: "blocked" as const,
      };
    }

    return { allowed: true as const, retryAfterSeconds: 0 };
  });
}

export async function registerOtpVerificationFailure(emailInput: string) {
  const email = normaliseEmail(emailInput);

  return mutateDatabase((database) => {
    pruneAuthLimits(database);
    const now = new Date();
    const existing = getLimitRecord(database, email, "otp_verify");

    if (!existing) {
      database.authLimits.push({
        id: nanoid(12),
        email,
        scope: "otp_verify",
        attempts: 1,
        windowStartedAt: now.toISOString(),
        lastAttemptAt: now.toISOString(),
        blockedUntil: null,
      });
      return {
        blocked: false,
        retryAfterSeconds: 0,
        attemptsRemaining: OTP_VERIFY_MAX_FAILURES - 1,
      };
    }

    const nowMs = now.getTime();
    const windowStartedAt = new Date(existing.windowStartedAt).getTime();
    const shouldResetWindow = nowMs - windowStartedAt > OTP_VERIFY_WINDOW_MS;
    const nextAttempts = shouldResetWindow ? 1 : existing.attempts + 1;

    existing.attempts = nextAttempts;
    existing.windowStartedAt = shouldResetWindow ? now.toISOString() : existing.windowStartedAt;
    existing.lastAttemptAt = now.toISOString();

    if (nextAttempts >= OTP_VERIFY_MAX_FAILURES) {
      existing.blockedUntil = new Date(nowMs + OTP_VERIFY_BLOCK_MS).toISOString();
      return {
        blocked: true,
        retryAfterSeconds: Math.ceil(OTP_VERIFY_BLOCK_MS / 1000),
        attemptsRemaining: 0,
      };
    }

    return {
      blocked: false,
      retryAfterSeconds: 0,
      attemptsRemaining: Math.max(0, OTP_VERIFY_MAX_FAILURES - nextAttempts),
    };
  });
}

export async function clearOtpVerificationFailures(emailInput: string) {
  const email = normaliseEmail(emailInput);

  await mutateDatabase((database) => {
    pruneAuthLimits(database);
    database.authLimits = database.authLimits.filter(
      (record) => !(record.email === email && record.scope === "otp_verify"),
    );
  });
}

export async function createSession(userId: string) {
  const session: Session = {
    id: nanoid(24),
    userId,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString(),
  };

  await mutateDatabase((database) => {
    database.sessions.push(session);
    const user = database.users.find((entry) => entry.id === userId);
    if (user) {
      user.lastSeenAt = new Date().toISOString();
    }
  });

  return session;
}

export async function deleteSession(sessionId: string) {
  await mutateDatabase((database) => {
    database.sessions = database.sessions.filter((session) => session.id !== sessionId);
  });
}

export async function getUserBySessionId(sessionId: string) {
  return mutateDatabase((database) => {
    const now = Date.now();
    database.sessions = database.sessions.filter(
      (session) => new Date(session.expiresAt).getTime() > now,
    );

    const session = database.sessions.find((entry) => entry.id === sessionId);
    if (!session) {
      return null;
    }

    const user = database.users.find((entry) => entry.id === session.userId);
    if (!user) {
      return null;
    }

    user.lastSeenAt = new Date().toISOString();
    return user;
  });
}

export async function getChatsForUser(userId: string) {
  const database = await readDatabase();
  return sortChats(database.chats.filter((chat) => chat.userId === userId));
}

export async function getChatForUser(chatId: string, userId: string) {
  const database = await readDatabase();
  return database.chats.find((chat) => chat.id === chatId && chat.userId === userId) ?? null;
}

export async function upsertChat(input: {
  chatId?: string | null;
  userId: string;
  title?: string;
  category?: ChatCategory;
  mode: ChatMode;
  detectedMood?: Chat["detectedMood"];
  messages: Chat["messages"];
}) {
  const timestamp = new Date().toISOString();

  return mutateDatabase((database) => {
    const existing = input.chatId
      ? database.chats.find((chat) => chat.id === input.chatId && chat.userId === input.userId)
      : null;

    const chat: Chat = existing
      ? {
          ...existing,
          title: input.title?.trim() || existing.title,
          category: input.category ?? existing.category ?? "general",
          mode: input.mode,
          detectedMood: input.detectedMood ?? existing.detectedMood ?? null,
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
          messages: input.messages,
        };

    database.chats = [chat, ...database.chats.filter((entry) => entry.id !== chat.id)];

    if (chat.shareId) {
      const share = database.shares.find((entry) => entry.id === chat.shareId);
      if (share) {
        share.messages = chat.messages;
        share.title = chat.title;
        share.updatedAt = timestamp;
      }
    }

    return chat;
  });
}

export async function deleteChatForUser(chatId: string, userId: string) {
  await mutateDatabase((database) => {
    const chat = database.chats.find((entry) => entry.id === chatId && entry.userId === userId);
    if (!chat) {
      return;
    }

    database.chats = database.chats.filter((entry) => entry.id !== chatId);

    if (chat.shareId) {
      database.shares = database.shares.filter((entry) => entry.id !== chat.shareId);
    }
  });
}

export async function updateChatPreferences(input: {
  chatId: string;
  userId: string;
  mode?: ChatMode;
  category?: ChatCategory;
  title?: string;
}) {
  return mutateDatabase((database) => {
    const chat = database.chats.find((entry) => entry.id === input.chatId && entry.userId === input.userId);

    if (!chat) {
      return null;
    }

    if (input.mode) {
      chat.mode = input.mode;
    }

    if (input.category) {
      chat.category = input.category;
    }

    if (input.title) {
      chat.title = input.title;
    }

    chat.updatedAt = new Date().toISOString();
    return chat;
  });
}

export async function shareChatForUser(chatId: string, userId: string, ownerName: string) {
  const timestamp = new Date().toISOString();

  return mutateDatabase((database) => {
    const chat = database.chats.find((entry) => entry.id === chatId && entry.userId === userId);
    if (!chat) {
      return null;
    }

    const shareId = chat.shareId ?? nanoid(10);
    const existingShare = database.shares.find((entry) => entry.id === shareId);

    const sharedChat: SharedChat = existingShare
      ? {
          ...existingShare,
          ownerName,
          title: chat.title,
          messages: chat.messages,
          updatedAt: timestamp,
        }
      : {
          id: shareId,
          chatId: chat.id,
          ownerName,
          title: chat.title,
          createdAt: timestamp,
          updatedAt: timestamp,
          messages: chat.messages,
        };

    chat.shareId = shareId;
    chat.updatedAt = timestamp;

    database.shares = [sharedChat, ...database.shares.filter((entry) => entry.id !== shareId)];

    return sharedChat;
  });
}

export async function getSharedChat(shareId: string) {
  const database = await readDatabase();
  return database.shares.find((share) => share.id === shareId) ?? null;
}

export async function setMessageFeedback(input: {
  chatId: string;
  userId: string;
  messageId: string;
  feedback: MessageFeedback | null;
}) {
  return mutateDatabase((database) => {
    const chat = database.chats.find((entry) => entry.id === input.chatId && entry.userId === input.userId);

    if (!chat) {
      return null;
    }

    chat.messages = chat.messages.map((message) =>
      message.id === input.messageId ? { ...message, feedback: input.feedback } : message,
    );
    chat.updatedAt = new Date().toISOString();

    return chat;
  });
}
