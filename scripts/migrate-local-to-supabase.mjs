import { readFile } from "fs/promises";
import path from "path";
import process from "process";

import { createClient } from "@supabase/supabase-js";

function normalizeSupabaseUrl(value) {
  if (!value) {
    return "";
  }

  return value.replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/g, "");
}

function toIso(value, fallback = new Date().toISOString()) {
  if (typeof value === "string" && value.trim()) {
    return value;
  }

  return fallback;
}

function parseBooleanFlag(flag) {
  return process.argv.includes(flag);
}

async function loadEnvFile() {
  const envPath = path.join(process.cwd(), ".env.local");

  try {
    const raw = await readFile(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) {
        continue;
      }

      const separatorIndex = trimmed.indexOf("=");
      if (separatorIndex === -1) {
        continue;
      }

      const key = trimmed.slice(0, separatorIndex).trim();
      const value = trimmed.slice(separatorIndex + 1).trim().replace(/^"(.*)"$/, "$1");

      if (!(key in process.env)) {
        process.env[key] = value;
      }
    }
  } catch {
    // Ignore missing .env.local so shell env can still be used.
  }
}

async function main() {
  await loadEnvFile();

  const dryRun = parseBooleanFlag("--dry-run");
  const sourcePath = path.join(process.cwd(), "data", "mdb-db.json");
  const sourceRaw = await readFile(sourcePath, "utf8");
  const source = JSON.parse(sourceRaw);

  const supabaseUrl = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.");
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const users = Array.isArray(source.users) ? source.users : [];
  const otpRecords = Array.isArray(source.otpRecords) ? source.otpRecords : [];
  const authLimits = Array.isArray(source.authLimits) ? source.authLimits : [];
  const sessions = Array.isArray(source.sessions) ? source.sessions : [];
  const chats = Array.isArray(source.chats) ? source.chats : [];
  const shares = Array.isArray(source.shares) ? source.shares : [];

  const payloads = {
    mdb_users: users.map((user) => ({
      id: String(user.id),
      auth_user_id: typeof user.authUserId === "string" && user.authUserId.trim() ? user.authUserId : null,
      name: String(user.name ?? "MDB User"),
      email: String(user.email ?? "").toLowerCase(),
      provider: user.provider === "google" || user.provider === "guest" ? user.provider : "email",
      ai_name: typeof user.aiName === "string" && user.aiName.trim() ? user.aiName : "MDB",
      memory: Array.isArray(user.memory) ? user.memory.filter(Boolean) : [],
      created_at: toIso(user.createdAt),
      last_seen_at: toIso(user.lastSeenAt),
    })),
    mdb_otp_records: otpRecords.map((record) => ({
      id: String(record.id),
      email: String(record.email ?? "").toLowerCase(),
      code: String(record.code ?? ""),
      purpose: record.purpose === "signup" ? "signup" : "login",
      name: typeof record.name === "string" && record.name.trim() ? record.name : null,
      created_at: toIso(record.createdAt),
      expires_at: toIso(record.expiresAt),
    })),
    mdb_auth_limits: authLimits.map((record) => ({
      id: String(record.id),
      email: String(record.email ?? "").toLowerCase(),
      scope: record.scope === "otp_verify" ? "otp_verify" : "otp_request",
      attempts: Number(record.attempts ?? 0),
      window_started_at: toIso(record.windowStartedAt),
      last_attempt_at: toIso(record.lastAttemptAt),
      blocked_until: record.blockedUntil ? toIso(record.blockedUntil) : null,
    })),
    mdb_sessions: sessions.map((session) => ({
      id: String(session.id),
      user_id: String(session.userId),
      created_at: toIso(session.createdAt),
      expires_at: toIso(session.expiresAt),
    })),
    mdb_chats: chats.map((chat) => ({
      id: String(chat.id),
      user_id: String(chat.userId),
      title: typeof chat.title === "string" && chat.title.trim() ? chat.title : "New chat",
      category: chat.category === "work" || chat.category === "personal" || chat.category === "study" ? chat.category : "general",
      mode: chat.mode === "calm" || chat.mode === "productivity" || chat.mode === "coding" ? chat.mode : "general",
      created_at: toIso(chat.createdAt),
      updated_at: toIso(chat.updatedAt),
      share_id: chat.shareId ? String(chat.shareId) : null,
      detected_mood:
        chat.detectedMood === "overwhelmed" ||
        chat.detectedMood === "low" ||
        chat.detectedMood === "focused" ||
        chat.detectedMood === "curious" ||
        chat.detectedMood === "neutral"
          ? chat.detectedMood
          : null,
      messages: Array.isArray(chat.messages) ? chat.messages : [],
    })),
    mdb_shares: shares.map((share) => ({
      id: String(share.id),
      chat_id: String(share.chatId),
      owner_name: typeof share.ownerName === "string" && share.ownerName.trim() ? share.ownerName : "MDB User",
      title: typeof share.title === "string" && share.title.trim() ? share.title : "Shared chat",
      created_at: toIso(share.createdAt),
      updated_at: toIso(share.updatedAt),
      messages: Array.isArray(share.messages) ? share.messages : [],
    })),
  };

  console.log("MDB Supabase migration");
  console.log(`Source: ${sourcePath}`);
  console.log(`Mode: ${dryRun ? "dry run" : "write"}`);

  for (const [table, rows] of Object.entries(payloads)) {
    console.log(`${table}: ${rows.length} row(s)`);
  }

  if (dryRun) {
    console.log("Dry run complete. No data was written.");
    return;
  }

  const orderedTables = [
    "mdb_users",
    "mdb_otp_records",
    "mdb_auth_limits",
    "mdb_sessions",
    "mdb_chats",
    "mdb_shares",
  ];

  for (const table of orderedTables) {
    const rows = payloads[table];
    if (!rows.length) {
      continue;
    }

    const { error } = await supabase.from(table).upsert(rows, { onConflict: "id" });
    if (error) {
      throw new Error(`Failed to migrate ${table}: ${error.message}`);
    }
  }

  console.log("Migration complete.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
