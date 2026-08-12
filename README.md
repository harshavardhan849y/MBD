# MBD AI Companion

MBD is a supportive, multi-model multilingual AI workspace built with Next.js 16, React 19, TypeScript, and Tailwind CSS v4. It features real-time SSE chat streaming across 8+ LLM models (OpenAI, Google Gemini, Anthropic Claude, Meta Llama, DeepSeek R1, Grok), multi-model parallel orchestration, email OTP authentication, guest preview mode, custom AI persona naming, saved conversation history, public share links, smart chat modes, reply length controls, memory fact extraction, mood detection, and browser speech input/output.

## What is included

- Clean landing, login, and sign-up pages
- User-defined AI naming inside the profile workspace
- Email OTP authentication with real SMTP or Resend delivery
- Supabase Google OAuth and email OTP session handling
- Supabase PostgreSQL data storage for users, chats, sessions, shares, OTPs, and rate limits
- Guest preview trial mode (10-message trial with IP rate limiting)
- MBD workspace with:
  - Calm / Productivity / Coding / General chat modes
  - Parallel Multi-Model execution (up to 5 models simultaneously) with comparative matrix and synthesis
  - Memory fact extraction based on past conversations
  - Mood-aware response shaping
  - Regenerate / make shorter / make detailed reply controls
  - Thumbs up / thumbs down feedback per message
  - Saved history with client-side search filtering
  - Public share links with unguessable tokens
  - Speech recognition input and text-to-speech output in supported browsers
  - Code artifacts with live sandboxed HTML/JS preview
  - Citation source cards with favicons
- OpenRouter multi-provider API completions (with automatic retries & local fallback)

## Tech stack

- Next.js 16 App Router
- React 19
- TypeScript 5.9
- Tailwind CSS v4
- Supabase PostgreSQL persistence (`supabase/schema.sql`)
- Nodemailer / Resend for OTP email delivery
- OpenAI SDK targeting OpenRouter API gateway
- Node.js Native Test Runner (`npm test`)

## Quick start

1. Install dependencies

```bash
npm install
```

2. Copy the environment template

```bash
cp .env.example .env.local
```

3. Set your credentials in `.env.local` (`OPENROUTER_API_KEY`, Supabase URL/Keys, SMTP credentials)

4. Run unit tests

```bash
npm test
```

5. Start the development server

```bash
npm run dev
```

6. Open [http://localhost:3000](http://localhost:3000)

## Environment variables

### AI & LLM Gateway

- `OPENROUTER_API_KEY`: Primary API key for multi-provider AI completions
- `OPENAI_API_KEY`: Alternative API key fallback for OpenAI models
- `OPENAI_MODEL`: Optional default model override (defaults to `meta-llama/llama-3.3-70b-instruct:free`)
- `NEXT_PUBLIC_SITE_URL`: Base URL for OpenRouter HTTP headers (e.g. `http://localhost:3000`)

### Supabase Auth & PostgreSQL

- `NEXT_PUBLIC_SUPABASE_URL`: Base URL of your Supabase instance
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Public client publishable key
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Legacy anonymous client key (optional fallback)
- `SUPABASE_SERVICE_ROLE_KEY`: Privileged server-side key for database CRUD operations

### Email OTP Delivery

- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_SECURE`
- `RESEND_API_KEY`, `RESEND_FROM`

Configure either SMTP or Resend for OTP passcode delivery.

## Database Setup

1. Apply [`supabase/schema.sql`](./supabase/schema.sql) in your Supabase SQL Editor to create all 6 required tables, indexes, and RLS policies.
2. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`.

## Known Limitations & Roadmap

See [`KNOWN_LIMITATIONS.md`](./KNOWN_LIMITATIONS.md) for documented features that have infrastructure prepared but are not yet wired into the UI (workspace multi-tenancy, normalized 3NF message storage, binary cloud file storage, Apple/Phone sign-in).

## Notes

- All data is stored in Supabase PostgreSQL
- Voice input depends on browser speech-recognition support
- Public shares are live snapshots that stay updated when the original chat changes
