import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { SupabaseDatabase } from "@/lib/supabase-schema";

function normalizeSupabaseUrl(value: string | undefined) {
  if (!value) {
    return "";
  }

  return value.replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/g, "");
}

export function getServerSupabaseConfig() {
  return {
    url: normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  };
}

export function isServerSupabaseStorageEnabled() {
  const { url, serviceRoleKey } = getServerSupabaseConfig();
  return Boolean(url && serviceRoleKey);
}

let adminClient: SupabaseClient<SupabaseDatabase> | null = null;

export function createServerSupabaseClient() {
  if (adminClient) {
    return adminClient;
  }

  const { url, serviceRoleKey } = getServerSupabaseConfig();

  if (!url || !serviceRoleKey) {
    throw new Error("Supabase server storage is not configured.");
  }

  adminClient = createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return adminClient;
}
