# MDB

MDB is a supportive multilingual AI workspace built with Next.js. It includes a clean glassmorphism UI, email OTP auth, guest preview mode, custom AI naming, saved chat history, public share links, smart chat modes, reply controls, memory, mood-aware behavior, and browser voice input/output.

## What is included

- Clean landing, login, and sign-up pages
- User-defined AI naming inside the profile workspace after login
- Email OTP authentication with real SMTP or Resend delivery
- Supabase Google OAuth and Supabase email OTP when `NEXT_PUBLIC_SUPABASE_URL` and a publishable key are configured
- Optional Supabase-backed MDB data storage for users, chats, sessions, shares, and OTP state
- Stable account linking through Supabase auth user ids, not only email matching
- Guest preview mode so the app stays usable while providers are still being wired
- MDB workspace with:
  - calm / productivity / coding / general chat modes
  - memory tags based on past conversations
  - mood-aware response shaping
  - regenerate / make shorter / make detailed reply controls
  - thumbs up / thumbs down feedback
  - saved history
  - searchable conversation list
  - public share links
  - voice input and text-to-speech in supported browsers
- OpenAI-backed replies when `OPENAI_API_KEY` is set
- Local demo AI fallback when no key is configured

## Tech stack

- Next.js App Router
- React 19
- Tailwind CSS v4
- Supabase PostgreSQL persistence through service-role tables in `supabase/schema.sql`
- Nodemailer for OTP delivery
- OpenAI SDK for live AI responses

## Quick start

1. Install dependencies

```bash
npm install
```

2. Copy the environment template

```bash
cp .env.example .env.local
```

3. Optional: set your OpenAI and SMTP credentials in `.env.local`

4. Start the app

```bash
npm run dev
```

5. Open [http://localhost:3000](http://localhost:3000)

## Environment variables

### AI

- `OPENAI_API_KEY`: enables real MDB responses
- `OPENAI_MODEL`: optional override, defaults to `gpt-4o-mini`

### Supabase Auth

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

MDB also accepts `NEXT_PUBLIC_SUPABASE_ANON_KEY` for compatibility, but Supabase now recommends a publishable key.
Use the base project URL such as `https://your-project.supabase.co`, not the `/rest/v1/` endpoint.

### Email OTP

- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_FROM`
- `SMTP_SECURE`
- `RESEND_API_KEY`
- `RESEND_FROM`

Configure either SMTP or Resend for OTP delivery. MDB no longer exposes OTP codes in the interface.

## Storage modes

- MDB stores app data in Supabase only.
- Apply [`supabase/schema.sql`](./supabase/schema.sql) and set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.

## Local To Supabase Migration

1. Apply [`supabase/schema.sql`](./supabase/schema.sql) in your Supabase project
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`
3. Preview the import:

```bash
npm run migrate:supabase:dry
```

4. Run the real migration:

```bash
npm run migrate:supabase
```

The migration is idempotent on row ids, so rerunning it is safe for the same dataset.

## Known Limitations & Roadmap

See [`KNOWN_LIMITATIONS.md`](./KNOWN_LIMITATIONS.md) for documented features that have infrastructure prepared but are not yet wired into the UI (workspace multi-tenancy, normalized message storage, file uploads, Apple/Phone sign-in).

## Notes

- All data is stored in Supabase PostgreSQL (local JSON storage is fully deprecated)
- Voice input depends on browser speech-recognition support
- Public shares are live snapshots that stay updated when the original chat changes
