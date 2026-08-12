-- ⚠️  NOT ACTIVE. Runtime uses supabase/schema.sql (JSONB messages in mdb_chats).
-- Do NOT run this migration unless you also update every query in src/lib/storage-supabase.ts
-- and backfill existing JSONB rows into the normalized tables.
-- See docs/future-schema/README.md for migration notes.
--
-- MBD AI Production Relational Database Normalization Migration Script
-- Database engine: PostgreSQL 15+ (Supabase)
-- Normalization: 3NF Relational Architecture with RLS & Foreign Key Cascades

BEGIN;

-- 1. ENABLE EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. MDB WORKSPACES TABLE
CREATE TABLE IF NOT EXISTS public.mdb_workspaces (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL,
    name VARCHAR(255) NOT NULL DEFAULT 'Personal Workspace',
    is_default BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. NORMALIZE MDB CHATS TABLE (Relational Workspace FK)
ALTER TABLE public.mdb_chats 
    ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.mdb_workspaces(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT FALSE;

-- Index for high-performance user conversation lookups
CREATE INDEX IF NOT EXISTS idx_mdb_chats_user_workspace ON public.mdb_chats(user_id, workspace_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_mdb_chats_share ON public.mdb_chats(share_id) WHERE share_id IS NOT NULL;

-- 4. NORMALIZE MDB MESSAGES TABLE (Replaces JSONB storage)
CREATE TABLE IF NOT EXISTS public.mdb_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    chat_id UUID NOT NULL REFERENCES public.mdb_chats(id) ON DELETE CASCADE,
    parent_message_id UUID REFERENCES public.mdb_messages(id) ON DELETE SET NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    model VARCHAR(100),
    tokens INT DEFAULT 0,
    latency_ms INT DEFAULT 0,
    feedback VARCHAR(10) CHECK (feedback IN ('up', 'down') OR feedback IS NULL),
    orchestration_mode VARCHAR(50) DEFAULT 'single',
    multi_model_results JSONB,
    synthesis_content TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for lightning-fast chat streaming & history loads
CREATE INDEX IF NOT EXISTS idx_mdb_messages_chat_created ON public.mdb_messages(chat_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_mdb_messages_parent ON public.mdb_messages(parent_message_id) WHERE parent_message_id IS NOT NULL;

-- 5. MDB ATTACHMENT STORAGE TABLE
CREATE TABLE IF NOT EXISTS public.mdb_attachments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    message_id UUID NOT NULL REFERENCES public.mdb_messages(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(50) NOT NULL,
    file_size INT NOT NULL,
    storage_path TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mdb_attachments_message ON public.mdb_attachments(message_id);

-- 6. MDB USER MEMORY TABLE (Replaces text[] array)
CREATE TABLE IF NOT EXISTS public.mdb_memories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL,
    fact TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mdb_memories_user ON public.mdb_memories(user_id) WHERE is_active = TRUE;

-- 7. ENABLE ROW LEVEL SECURITY (RLS)
ALTER TABLE public.mdb_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mdb_chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mdb_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mdb_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mdb_memories ENABLE ROW LEVEL SECURITY;

-- 8. STRICT SECURITY POLICIES FOR USER DATA ISOLATION
-- Workspaces
CREATE POLICY "Users access own workspaces" ON public.mdb_workspaces
    FOR ALL USING (auth.uid() = user_id);

-- Chats
CREATE POLICY "Users access own chats" ON public.mdb_chats
    FOR ALL USING (auth.uid() = user_id);

-- Messages (Inherited via Chat ownership check)
CREATE POLICY "Users access own chat messages" ON public.mdb_messages
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.mdb_chats c 
            WHERE c.id = mdb_messages.chat_id AND c.user_id = auth.uid()
        )
    );

-- Attachments (Inherited via Message & Chat ownership check)
CREATE POLICY "Users access own message attachments" ON public.mdb_attachments
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.mdb_messages m 
            JOIN public.mdb_chats c ON c.id = m.chat_id 
            WHERE m.id = mdb_attachments.message_id AND c.user_id = auth.uid()
        )
    );

-- User Memories
CREATE POLICY "Users access own memories" ON public.mdb_memories
    FOR ALL USING (auth.uid() = user_id);

COMMIT;
