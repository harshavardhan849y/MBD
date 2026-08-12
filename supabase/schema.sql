-- Active Database Schema for MBD AI
-- Database engine: PostgreSQL 15+ (Supabase)

create table if not exists public.mdb_users (
  id text primary key,
  auth_user_id text unique,
  name text not null,
  email text not null unique,
  provider text not null default 'email',
  ai_name text not null default 'MDB',
  memory jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table if not exists public.mdb_sessions (
  id text primary key,
  user_id text not null references public.mdb_users(id) on delete cascade,
  created_at timestamptz not null,
  expires_at timestamptz not null
);

create index if not exists mdb_sessions_user_id_idx on public.mdb_sessions (user_id);

create table if not exists public.mdb_chats (
  id text primary key,
  user_id text not null references public.mdb_users(id) on delete cascade,
  title text not null,
  category text not null default 'general',
  mode text not null default 'general',
  created_at timestamptz not null,
  updated_at timestamptz not null,
  share_id text,
  detected_mood text,
  messages jsonb not null default '[]'::jsonb
);

create index if not exists mdb_chats_user_id_idx on public.mdb_chats (user_id);
create index if not exists mdb_chats_updated_at_idx on public.mdb_chats (updated_at desc);

create table if not exists public.mdb_shares (
  id text primary key,
  chat_id text not null references public.mdb_chats(id) on delete cascade,
  owner_name text not null,
  title text not null,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  messages jsonb not null default '[]'::jsonb
);

create index if not exists mdb_shares_chat_id_idx on public.mdb_shares (chat_id);

-- Auth & OTP System Tables
create table if not exists public.mdb_otp_records (
  id text primary key,
  email text not null,
  code text not null,
  purpose text not null default 'login',
  name text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists mdb_otp_records_email_idx on public.mdb_otp_records (email);

create table if not exists public.mdb_auth_limits (
  id text primary key,
  email text not null,
  scope text not null,
  attempts int not null default 0,
  window_started_at timestamptz not null default now(),
  last_attempt_at timestamptz not null default now(),
  blocked_until timestamptz
);

create index if not exists mdb_auth_limits_email_scope_idx on public.mdb_auth_limits (email, scope);

-- Row Level Security (RLS) Enablement & Basic Policies
alter table public.mdb_users enable row level security;
alter table public.mdb_sessions enable row level security;
alter table public.mdb_chats enable row level security;
alter table public.mdb_shares enable row level security;
alter table public.mdb_otp_records enable row level security;
alter table public.mdb_auth_limits enable row level security;

-- Basic RLS Policies (for anon/authenticated key usage; Service Role bypasses these)
create policy "Public read for shares" on public.mdb_shares for select using (true);
