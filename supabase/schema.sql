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

-- 7. Chat Folders Table (Phase 2.4 Workspace Multi-Tenancy)
create table if not exists public.mdb_folders (
  id text primary key,
  user_id text not null references public.mdb_users(id) on delete cascade,
  name text not null,
  color text default '#6366F1',
  icon text default 'folder',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mdb_folders_user_idx on public.mdb_folders (user_id);

-- 8. User Workspaces Table (Phase 2.4 Multi-Tenancy)
create table if not exists public.mdb_workspaces (
  id text primary key,
  user_id text not null references public.mdb_users(id) on delete cascade,
  name text not null,
  slug text not null,
  icon text default 'briefcase',
  is_default boolean default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mdb_workspaces_user_idx on public.mdb_workspaces (user_id);

-- Row Level Security (RLS) Enablement & Granular Policies
alter table public.mdb_users enable row level security;
alter table public.mdb_sessions enable row level security;
alter table public.mdb_chats enable row level security;
alter table public.mdb_shares enable row level security;
alter table public.mdb_otp_records enable row level security;
alter table public.mdb_auth_limits enable row level security;
alter table public.mdb_folders enable row level security;
alter table public.mdb_workspaces enable row level security;

-- RLS Policies for Client-side Direct Access (Defense-in-depth behind Service Role)
create policy "Public read for shares" on public.mdb_shares for select using (true);
create policy "Users read own chats" on public.mdb_chats for select using (auth.uid()::text = user_id);
create policy "Users insert own chats" on public.mdb_chats for insert with check (auth.uid()::text = user_id);
create policy "Users update own chats" on public.mdb_chats for update using (auth.uid()::text = user_id);
create policy "Users delete own chats" on public.mdb_chats for delete using (auth.uid()::text = user_id);
create policy "Users access own folders" on public.mdb_folders for all using (auth.uid()::text = user_id);
create policy "Users access own workspaces" on public.mdb_workspaces for all using (auth.uid()::text = user_id);
