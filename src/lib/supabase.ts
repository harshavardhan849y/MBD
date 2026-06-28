import { createClient, type Session, type User as SupabaseUser } from "@supabase/supabase-js";

let browserClient: ReturnType<typeof createClient> | null = null;

function normalizeSupabaseUrl(value: string | undefined) {
  if (!value) {
    return "";
  }

  return value.replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/g, "");
}

export function getSupabaseConfig() {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

  return {
    url,
    key,
  };
}

export function isSupabaseConfigured() {
  const { url, key } = getSupabaseConfig();
  return Boolean(url && key);
}

export function createBrowserSupabaseClient() {
  if (typeof window === "undefined") {
    throw new Error("Supabase browser client can only be created in the browser.");
  }

  if (browserClient) {
    return browserClient;
  }

  const { url, key } = getSupabaseConfig();

  if (!url || !key) {
    throw new Error("Supabase environment variables are missing.");
  }

  browserClient = createClient(url, key, {
    auth: {
      autoRefreshToken: true,
      detectSessionInUrl: true,
      persistSession: true,
    },
  });

  return browserClient;
}

export async function fetchSupabaseUser(accessToken: string) {
  const { url, key } = getSupabaseConfig();

  if (!url || !key) {
    throw new Error("Supabase environment variables are missing.");
  }

  const response = await fetch(`${url}/auth/v1/user`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: key,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Supabase user lookup failed. ${details}`.trim());
  }

  return (await response.json()) as SupabaseUser;
}

export function buildAuthRedirectPath(nextPath: string) {
  return `/auth/callback?next=${encodeURIComponent(nextPath)}`;
}

export function getSupabaseAccessToken(session: Session | null | undefined) {
  return session?.access_token ?? "";
}
