import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceKey) {
  console.error("Error: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in environment.");
  process.exit(1);
}

const client = createClient(supabaseUrl, serviceKey);

async function run3NFMessageMigration() {
  console.log("🚀 Starting Phase 2.2 3NF Relational Message Migration...");

  // 1. Fetch all chats from mdb_chats
  const { data: chats, error: chatsError } = await client
    .from("mdb_chats")
    .select("id, user_id, messages");

  if (chatsError) {
    console.error("Failed to fetch chats:", chatsError.message);
    process.exit(1);
  }

  console.log(`Found ${chats?.length || 0} chat rows to inspect...`);
  let migratedMessagesCount = 0;

  for (const chat of chats || []) {
    const messages = Array.isArray(chat.messages) ? chat.messages : [];
    for (const msg of messages) {
      if (!msg.id || !msg.content) continue;

      const { error: insertError } = await client.from("mdb_messages").upsert({
        id: msg.id,
        chat_id: chat.id,
        user_id: chat.user_id,
        role: msg.role,
        content: msg.content,
        model: msg.model || null,
        attachments: msg.attachments || null,
        sources: msg.sources || null,
        created_at: msg.createdAt || new Date().toISOString(),
      });

      if (!insertError) {
        migratedMessagesCount++;
      } else {
        console.warn(`[3NF Migration Warning] Could not migrate message ${msg.id}:`, insertError.message);
      }
    }
  }

  console.log(`✅ Phase 2.2 Migration Complete! Successfully migrated ${migratedMessagesCount} messages to mdb_messages relational table.`);
}

run3NFMessageMigration().catch((err) => {
  console.error("Migration error:", err);
  process.exit(1);
});
