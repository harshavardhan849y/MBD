# Future Schema: 3NF Normalization Migration

> **Status**: NOT ACTIVE — This migration is a future production target.

## What this is

`supabase_migration.FUTURE.sql` contains a normalized 3NF schema that replaces
the current JSONB-based message storage with proper relational tables:

| New Table          | Replaces                            |
| :----------------- | :----------------------------------- |
| `mdb_workspaces`   | Planned multi-workspace support     |
| `mdb_messages`     | `mdb_chats.messages` JSONB column   |
| `mdb_attachments`  | Attachment metadata per message     |
| `mdb_memories`     | `mdb_users.memory` JSONB column     |

It also adds Row Level Security (RLS) policies to all five new/modified tables.

## When to run this migration

Only run this when you hit a real pain point with JSONB, for example:
- You need to query or filter individual messages efficiently (JSONB makes this awkward)
- You need per-message indexes for search
- You need to JOIN messages with other tables

## What you must do before running it

1. **Write a backfill script** to copy existing JSONB `messages` arrays from
   `mdb_chats` rows into the new `mdb_messages` table
2. **Update every query** in `src/lib/storage-supabase.ts` (~909 lines) to
   use the normalized tables instead of JSONB
3. **Update the TypeScript schema** in `src/lib/supabase-schema.ts` to match
4. **Test thoroughly** — this is a multi-day migration task, not a quick fix

## Current runtime schema

The live application uses `supabase/schema.sql`, which stores messages as a
JSONB array column on `mdb_chats`. All application code in
`src/lib/storage-supabase.ts` operates against this schema.
