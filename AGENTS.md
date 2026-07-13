<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# ReplyPilot

AI reply assistant for local businesses. A business connects its accounts
(Google reviews, Instagram DMs, WhatsApp); AI drafts on-brand replies; the owner
approves/edits or turns on auto-send. Target market: international. Revenue:
monthly subscription (Stripe).

## Stack
- Next.js 16 (App Router, TypeScript) + Tailwind v4 + shadcn/ui (radix-nova, lucide icons)
- Supabase (Postgres + Auth + RLS) — from Step 2
- Claude API (reply generation) — from Step 2
- Vercel + Vercel Cron / QStash (scheduled jobs) — from Step 3
- Stripe (billing) — from Step 4

## Build steps (build & confirm one at a time)
- [x] **Step 1 — Skeleton with test data.** Unified inbox, message detail with
      suggested-reply placeholder, brand-voice form, landing. Hardcoded mock
      data, no AI / DB / integrations. `npm run build` passes.
- [ ] **Step 2 — AI brain.** `POST /api/ai/generate-reply` (message + voice
      profile → Claude → `{reply, confidence, flags[]}`), output validation +
      one retry, approve/edit/reject on detail page (send is mock — status
      change only), Supabase persistence + seed script.
- [ ] **Step 3 — Real channels (Google first).** Google OAuth + review polling
      cron + real send. Meta webhooks for IG DM & WhatsApp behind a feature flag
      until App Review. Token encryption; log sends/errors in `replies`.
- [ ] **Step 4 — Users, billing, polish.** Supabase Auth + RLS, onboarding,
      Stripe Checkout + webhook (Starter: Google only / Pro: all + auto-send),
      auto-send with min-rating rule.

## Architecture
- **Multi-tenant**: every row has `business_id`; isolation via RLS
  (`business_id IN (select id from businesses where owner_id = auth.uid())`).
- **Unified inbox**: every review/DM from any channel is one `message` with a
  different `channel`. One data model, three channels.
- **Channel adapters**: each channel is an adapter implementing a shared
  interface (`fetchMessages`, `sendReply`, `verifyWebhook`) in
  `lib/channels/types.ts`. New channel = new file. (Added in Step 3.)
- **Brand voice**: onboarding collects sample replies + tone; injected into the
  Claude prompt. (Wired in Step 2.)

## Current folder map (Step 1)
```
src/
  app/
    (marketing)/page.tsx            landing
    (dashboard)/
      layout.tsx                    sidebar shell
      inbox/page.tsx                unified inbox + filters
      inbox/[messageId]/page.tsx    detail + suggested-reply placeholder
      settings/voice/page.tsx       brand voice form
      settings/channels/page.tsx    channels (placeholder until Step 3)
  components/
    dashboard/sidebar-nav.tsx
    inbox/{inbox-view,channel-badge,status-badge,star-rating}.tsx
    settings/voice-form.tsx
    ui/…                            shadcn components
  lib/
    types.ts                        domain types (mirror future DB schema)
    format.ts                       time/date helpers
    mock/messages.ts                12 sample messages
```
Deferred until later steps: `lib/ai/`, `lib/channels/`, `lib/supabase/`,
`app/api/*`, `db/migrations/`.

## Rules
- All secrets only in `.env.local` (git-ignored). Never commit. See
  `.env.local.example` for the full list.
- Separate commit per step; say what you're building and why before each step.
- Test at the end of each step, then move on.
- Always validate Claude's JSON output; never send an AI reply without human
  approval unless auto-send is on.
- Each channel adapter implements the shared `lib/channels/types.ts` interface.
