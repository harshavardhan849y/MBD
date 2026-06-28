import { NextResponse } from "next/server";

import { isAiConfigured } from "@/lib/ai";
import { getServerSupabaseConfig, isServerSupabaseStorageEnabled } from "@/lib/supabase-admin";
import { isSupabaseConfigured } from "@/lib/supabase";

export async function GET() {
  try {
    const serverSupabase = getServerSupabaseConfig();

    return NextResponse.json({
      ai: {
        configured: isAiConfigured(),
      },
      auth: {
        supabaseConfigured: isSupabaseConfigured(),
      },
      storage: {
        mode: isServerSupabaseStorageEnabled() ? "supabase" : "local",
        supabaseUrlConfigured: Boolean(serverSupabase.url),
        serviceRoleConfigured: Boolean(serverSupabase.serviceRoleKey),
        storageToggleEnabled: serverSupabase.storageEnabled,
      },
    });
  } catch (error) {
    console.error("[MDB system status]", error);
    return NextResponse.json({ error: "MDB could not load system status." }, { status: 500 });
  }
}
