<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# ReplyPilot — spec v2 (serious build)

AI reply assistant for local businesses. A business connects its accounts
(Google reviews, Instagram DMs, WhatsApp, Telegram); AI drafts on-brand
replies; the owner approves/edits or turns on auto-send. International
market, English UI, monthly subscription (Stripe).

Act as a senior full-stack engineer. Work step by step: before each step say
what you're building and why; at the end of each step run the tests, update
BUGLOG.md, make a separate commit, and **do not start the next step without
the user's confirmation**. If a product decision is needed — don't build, ask.

## Stack
Next.js 16 (App Router, TS) + Tailwind v4 + shadcn/ui · Supabase
(Postgres/Auth/RLS via `@supabase/ssr` + `@supabase/supabase-js`) · Claude API
· Vercel (+ Vercel Cron) · Stripe.

## Design constraints (bake these in, don't retrofit)

1. **External approvals take weeks** (Google Business Profile API access,
   Meta App Review for IG/WhatsApp) — **Telegram is the exception**: a bot
   token from @BotFather, no review, no OAuth, live same-day. Therefore:
   every channel is an adapter behind the shared interface in
   `lib/channels/types.ts` (`fetchMessages`, `sendReply`, `verifyWebhook`),
   plus a `MockAdapter`. Switch per channel with `CHANNEL_<NAME>_MODE=mock|live`.
   The whole product must work fully in mock mode.
2. **Vercel limits**: serverless timeout (~10s Hobby / ~60s Pro) → AbortController
   + explicit timeout on every Claude call; heavy work (polling all accounts)
   chunked inside cron. Filesystem is read-only → logs go to DB, never disk.
   Cron timing is approximate → Google polling must be idempotent
   (upsert on `(channel_account_id, external_id)`).
3. **Claude API**: output can be malformed → use **tool-use (structured
   output)** as primary defense, zod-validate as second layer, one retry with
   the error in the prompt; final failure → message status `needs_human` +
   error log. Truncate inbound content (cap input length). Cheaper model for
   simple messages. Never send an AI reply without validation + `do_not_say`
   filter. **Prompt injection**: customer content is untrusted data — wall it
   off explicitly in the prompt structure; never let it override instructions.
4. **Channel rules**: Instagram/WhatsApp have a 24h messaging window → check
   `received_at`, block sending after the window with a clear UI message
   (WhatsApp templates deferred post-MVP). Telegram has no such window and no
   token to refresh (a bot token doesn't expire) — its webhook is verified
   via the `X-Telegram-Bot-Api-Secret-Token` header instead of a signature.
   Google reviews have no webhook → cron polling; reviews can be
   edited/deleted → upsert + soft-delete (`deleted_at`). OAuth tokens expire
   → store encrypted refresh token, auto-refresh; on refresh failure set
   account status `disconnected` and surface it in UI.
5. **Security & multi-tenancy**:
   - RLS on every table **in the same migration that creates it**.
   - Tokens encrypted with AES-256-GCM (`TOKEN_ENCRYPTION_KEY`, 32-byte
     base64; fresh random 12-byte nonce per value; store `nonce:ciphertext`).
   - Webhook signatures verified (Meta `X-Hub-Signature-256` + GET
     `hub.challenge`; Stripe `stripe-signature` **on the raw body**, and
     dedupe by `event.id`).
   - Cron routes require `Authorization: Bearer ${CRON_SECRET}`.
   - `/api/health`: public response is minimal (`status`, `version`); full
     details (db/ai/env) only with the secret header. Never enumerate missing
     env names publicly. AI "ping" = key-format check, not a paid API call.
   - service_role key server-only (`import "server-only"`), never in client
     bundles. All secrets in `.env.local`; `.env.example` committed with no
     values and kept in sync.
   - `/dev/logs` available only in development for now; when auth lands
     (Step 4) it additionally requires an authenticated owner + env flag.
6. **Supabase**: use `@supabase/ssr` / supabase-js over HTTP (no direct
   Postgres connections); free tier pauses when idle — health check surfaces
   db failures clearly.

## Monitoring & bug tracking (built in Step 1, not at the end)

- **`error_logs` table** (schema below) + **`lib/logger.ts`**:
  `log(level, scope, message, {context, stack, businessId, stage, persist})`.
  Console in dev; persisted to DB for `warn`+ always, or when `persist: true`
  (e.g. `info` AI-generation metrics). Auto-redaction: any context key
  matching token/key/secret/password/authorization/cookie is stripped; string
  values truncated; **never log full customer content, emails or phone
  numbers — log `message_id` + lengths instead.** Logger failures never crash
  the request (fire-and-forget with catch).
- **`lib/errors.ts`**: `AppError(code, message, status)` +
  `withErrorHandler(scope, handler)` wrapping every API route: uncaught error
  → `fatal` log + clean JSON `{error: {code, message}}` (no stack to client).
- **`/dev/logs` page**: last 200 logs, filter by level/scope/stage, context
  viewer; summary cards (error/fatal count last 24h, latest error per scope).
- **`GET /api/health`**: public `{status, version}`; with secret header adds
  `{db, ai, env: [missing]}`. Checked with curl at the end of every step.
- **`BUGLOG.md`** in repo root. Every bug found during dev/test gets a row
  **before** the fix: `| # | date | step | bug | root cause | fix | commit |`.
  At the end of each step add a "Step X wrap-up": what broke, what stayed
  fragile, what risk moves to the next step.

## Database schema (final)

Enums: `channel('google','instagram','whatsapp','telegram')`,
`message_type('review','dm')`,
`message_status('new','drafted','approved','sent','ignored','needs_human')`,
`channel_account_status('connected','disconnected','error')`,
`reply_generated_by('ai','human')`, `reply_send_status('pending','sent','failed')`,
`log_level('debug','info','warn','error','fatal')`.

```
businesses            id pk, owner_id → auth.users, name, plan default 'starter',
                      stripe_customer_id, created_at, updated_at
channel_accounts      id pk, business_id fk, channel, external_id,
                      access_token_encrypted, refresh_token_encrypted,
                      status default 'connected', connected_at, updated_at,
                      UNIQUE(business_id, channel, external_id)
brand_voice_profiles  id pk, business_id fk UNIQUE, tone_description,
                      sample_replies jsonb, language default 'en', signature,
                      do_not_say text[], updated_at
messages              id pk, business_id fk, channel_account_id fk, channel,
                      type, external_id, author_name, content,
                      rating int null CHECK 1..5, received_at, status default 'new',
                      deleted_at null (soft delete), created_at, updated_at,
                      UNIQUE(channel_account_id, external_id),
                      INDEX(business_id, status, received_at DESC)
replies               id pk, message_id fk, business_id fk, draft, final null,
                      generated_by, edited bool, sent_at null,
                      send_status default 'pending', error null, created_at, updated_at
settings              business_id pk fk, auto_send bool default false,
                      auto_send_min_rating int default 4, notify_email bool,
                      updated_at
error_logs            id pk, business_id null, level, stage, scope, message,
                      stack null, context jsonb, created_at,
                      INDEX(created_at DESC), INDEX(scope)
```

RLS: every tenant table → `business_id IN (SELECT id FROM businesses WHERE
owner_id = auth.uid())` (businesses: `owner_id = auth.uid()`). `error_logs`:
RLS enabled with **no policies** — server-only via service role.
`updated_at` maintained by trigger. Auto-send for DMs is a Step 4 product
question (min-rating only applies to reviews) — ask, don't assume.

## Folder map
```
src/app/
  (marketing)/page.tsx
  (dashboard)/inbox/page.tsx, inbox/[messageId]/page.tsx
  (dashboard)/settings/{voice,channels}/page.tsx   (+billing in Step 4)
  (dashboard)/dev/logs/page.tsx
  (demo)/embed/page.tsx                            (public demo, see below)
  api/health/route.ts
  api/dev/test-error/route.ts                      (dev-only, verifies logging)
  api/ai/generate-reply/route.ts                   (Step 2)
  api/demo/generate-reply/route.ts                 (public demo, see below)
  api/cron/keep-alive/route.ts                     (daily Supabase wake-up + outage detector)
  api/webhooks/{meta,stripe}/route.ts              (Step 3/4)
  api/channels/google/oauth/route.ts               (Step 3)
  api/cron/poll-google-reviews/route.ts            (Step 3)
src/components/demo/embed-demo.tsx                 (public demo UI)
src/lib/
  logger.ts, errors.ts
  supabase/server.ts
  ai/{provider,prompt,generateReply,validate,demoReply}.ts
  channels/{types,mock}.ts  (+google,instagram,whatsapp,telegram in Step 3)
  data/messages.ts, data/voice.ts
  demo/{samples,rateLimit}.ts                      (public demo, see below)
  types.ts, format.ts
db/migrations/*.sql   db/seed.mjs
BUGLOG.md   .env.example   vercel.json (cron schedule)
```

## Public demo (portfolio feature — not one of the 4 roadmap steps)
Built 2026-08-01, before any real paying customer, so this repo can carry a
runnable, embeddable demo on the personal marketing site
(`sabertabatabaei.com`, a separate Next.js repo at
`~/Claude Code Projects/Website`) rather than a static screenshot. Lives
entirely at `/embed` + `/api/demo/generate-reply`: no message row, no
business_id, no auth — a visitor picks a channel/tone/language and gets one
AI reply. Rules that apply to it specifically:
- **`lib/ai/provider.ts`** is the one place the app calls Claude — both
  `generateReply.ts` (business flow) and `demoReply.ts` (public demo) call
  through it. Keep it thin: one call, no retry policy, no domain validation
  (those stay in each caller, since do_not_say/output caps differ per use
  case).
- **Three-layer rate limiting** (`lib/demo/rateLimit.ts`, cheapest-first):
  in-memory burst (`DEMO_BURST_LIMIT`, default 6/10min/IP) → Supabase-backed
  per-IP daily (`DEMO_PER_IP_DAILY_LIMIT`, default 15/day) → Supabase-backed
  global daily (`DEMO_GLOBAL_DAILY_LIMIT`, default 150/day — the real cost
  ceiling, protects against distributed/many-visitor abuse regardless of
  per-IP behavior). The daily counters use one atomic Postgres RPC
  (`demo_rate_limit_increment`, migration `0002`) — a single
  `INSERT...ON CONFLICT...RETURNING`, so concurrent requests at the boundary
  can't race past the limit.
- **Degraded mode (fail open, never silent).** Supabase's free tier pauses an
  idle project, which once took the demo down with 500s (BUGLOG #8). When the
  DB-backed layers are unreachable the demo now falls back to much tighter
  in-memory ceilings (`DEMO_DEGRADED_BURST_LIMIT` 2/IP,
  `DEMO_DEGRADED_GLOBAL_LIMIT` 30/hour/instance) instead of erroring. This
  trade is only acceptable because it is loud: the signal goes to
  **`console.error`, never `log()`** — `log()` persists to `error_logs` in the
  same database that just failed, so it would drop exactly the event that
  matters. Console output reaches Vercel's runtime logs regardless of
  NODE_ENV. `GET /api/cron/keep-alive` (daily via `vercel.json`, authorized by
  `Authorization: Bearer $CRON_SECRET`, which Vercel Cron sends automatically)
  is the active half: it keeps the project awake and answers **503 on a failed
  ping on purpose**, so a bad run shows up red in Vercel's cron dashboard.
- `/embed` is fully bilingual (EN/FA + RTL), no next-intl — just a small
  string dictionary and a `dir` attribute, since it's one page, not a whole
  site. `?lang=en|fa` sets the initial language so the host page can deep-link
  the right variant; defaults to Persian (the primary audience).
- CSP: `/embed` sends `Content-Security-Policy: frame-ancestors 'self'
  https://sabertabatabaei.com https://www.sabertabatabaei.com` (see
  `next.config.ts`); every other route defaults to `frame-ancestors 'none'`.
  Add new embed domains to `EMBED_ALLOWED_ORIGINS` in `next.config.ts`, not
  by loosening the default.
- Never let this route touch `messages`/`replies`/any tenant table — it must
  stay fully decoupled from the business schema.
- Follow-up (not done in this repo): wiring the actual `<iframe>` into
  `sabertabatabaei.com`'s `work` page.

## Steps

- [x] **Step 1 — Skeleton + logging infra (no AI, all mock).**
  Migrations for all tables with RLS + seed (demo user/business + 20 messages
  across 4 channels — Telegram added post-Step-1 via migration `0003`, see
  BUGLOG). logger, withErrorHandler, /api/health, /dev/logs, BUGLOG.md.
  Unified inbox reads from DB (channel/status filters), message detail,
  brand-voice form persisted to DB. Channel adapters: types + mock.
  ✅ Test: `npm run build` clean; health green via curl; throw a deliberate
  error and see it appear in /dev/logs.
- [x] **Step 2 — AI brain.** `POST /api/ai/generate-reply`: message + voice
  profile → Claude (structured output via `messages.parse` + zodOutputFormat)
  → `{reply, confidence, flags[]}`, zod + one retry; final failure →
  `needs_human` + log. `do_not_say` filter on output. Approve/Edit/Reject
  wired (send = MockAdapter). Model routing: sensitive/long →
  `claude-opus-4-8`, simple → `claude-haiku-4-5`. Per-generation info-log
  (model, input chars, latency, confidence, flags) in /dev/logs.
  Timeout 20s + SDK retry for network errors. Prompt-injection wall around
  customer content. Dev-only `simulateInvalid` hook tests retry+needs_human.
- [ ] **Step 3 — Live channels (Google + Telegram first, Meta behind flag).**
  Google adapter live: OAuth + auto-refresh + idempotent cron polling + real
  send. Telegram adapter live: bot token (no OAuth, no App Review) + webhook
  verified via `X-Telegram-Bot-Api-Secret-Token` + real send — the cheapest
  channel to light up, so a natural first pairing with Google. Meta webhook
  with signature verify; IG/WA stay `mock` until App Review; test with
  sample payloads via curl. Enforce 24h messaging window (Instagram/WhatsApp
  only — Telegram has none).
  ✅ Test: real test Google Business Profile; a real Telegram bot via
  @BotFather; webhooks via curl; revoke a token deliberately → account
  becomes `disconnected` + log row.
- [ ] **Step 4 — Auth, billing, polish.** Supabase Auth (email/password) +
  onboarding (signup → business → voice → channels). Stripe Checkout +
  webhook; Starter (Google only) / Pro (all 4 channels + auto-send with
  min-rating). Loading/error/empty states. ✅ Test: full new-user scenario;
  RLS with two accounts (no cross-tenant reads); final BUGLOG wrap-up.

## Rules
1. Secrets only in `.env.local`; keep `.env.example` in sync (no values).
2. One commit per step; explain before, test + BUGLOG wrap-up after.
3. No AI output sent without validation; auto-send only by explicit setting.
4. Every bug: BUGLOG row first, then fix.
5. Sensitive data (tokens, customer emails/content) never in logs.
6. Product decision needed → don't build, ask.

## Environment variables
```
NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY
ANTHROPIC_API_KEY
CHANNEL_GOOGLE_MODE / CHANNEL_INSTAGRAM_MODE / CHANNEL_WHATSAPP_MODE / CHANNEL_TELEGRAM_MODE   # mock|live
GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET
META_APP_ID / META_APP_SECRET / META_WEBHOOK_VERIFY_TOKEN / WHATSAPP_PHONE_NUMBER_ID
TELEGRAM_BOT_TOKEN / TELEGRAM_WEBHOOK_SECRET
STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET / NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
TOKEN_ENCRYPTION_KEY   # 32-byte base64, generated locally
CRON_SECRET            # protects cron routes + full health output
DEV_LOGS_ENABLED
DEMO_BURST_LIMIT / DEMO_BURST_WINDOW_MS                    # optional, public demo
DEMO_PER_IP_DAILY_LIMIT / DEMO_GLOBAL_DAILY_LIMIT           # optional, public demo
DEMO_MAX_INPUT_CHARS / DEMO_MAX_OUTPUT_CHARS                # optional, public demo
```
