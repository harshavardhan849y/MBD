# Known Limitations & Roadmap

This document lists features that have infrastructure prepared or client-side UI implemented but are
**not yet fully wired to persistent cloud backends**. They are intentional roadmap items.

---

## 1. File Attachment Storage (Binary Backend)

**Status**: Client-side metadata & prompt context active — binary blob storage planned.

- File picker, drag-and-drop, and preview chips work in `Workspace`
- Attachment metadata (filename, size, type) is passed in chat context
- Binary file storage in Supabase Storage buckets is planned for Phase 2

## 2. Workspace Multi-Tenancy

**Status**: Table defined in future schema, UI not built — planned post-launch.

- `mdb_workspaces` table is defined in `docs/future-schema/supabase_migration.FUTURE.sql`
- `mdb_chats` has a `workspace_id` FK column in the future schema
- No workspace selector, creation, or switching UI exists yet
- All chats currently belong directly to the user account

## 3. Normalized Message Storage (3NF Database)

**Status**: Migration SQL exists, not activated — see `docs/future-schema/`.

- Current runtime stores messages as a JSONB array on `mdb_chats.messages`
- Future schema defines a relational `mdb_messages` table with per-message indexing
- To eliminate JSONB write amplification on very long chats, run 3NF migration
- See `docs/future-schema/README.md` for detailed migration prerequisites

## 4. Row Level Security (Active Schema)

**Status**: RLS enabled on active schema — Service Role key bypasses by design.

- `supabase/schema.sql` enables RLS on all 6 tables
- Server endpoints use the privileged Service Role key (`SUPABASE_SERVICE_ROLE_KEY`)
- User isolation is enforced at the application layer via mandatory `user_id` filters (audited ✅)
- When transitioning to client-side anon-key queries, add per-user RLS policies

## 5. Apple Sign-In & Phone Number Auth

**Status**: UI buttons styled with "Coming Soon" badges, backend providers not wired.

- "Continue with Apple" and "Continue with Phone" buttons display "Coming Soon" badges
- Clicking them shows a notice advising users to sign in with Google or Email OTP

## 6. Monolithic Component Refactoring (`workspace.tsx`)

**Status**: Functional monolith (~2,550 lines), modular split planned.

- `workspace.tsx` currently encapsulates sidebar, header, thread, composer, streaming, and settings
- Functional and fully working, but planned for decomposition into `Sidebar`, `ChatThread`, `Composer`, and `Header` subcomponents for team scaling

---

> **Last updated**: August 10, 2026
