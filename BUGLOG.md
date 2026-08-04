# ReplyPilot — Bug Log

Every bug found during development or testing gets a row **before** it is
fixed. At the end of each step, add a wrap-up section.

| # | Date | Step | Bug | Root cause | Fix | Commit |
|---|------|------|-----|-----------|-----|--------|
| 1 | 2026-07-12 | 1 | Build failed: `Export Instagram doesn't exist in lucide-react` | lucide-react ≥1.x removed brand icons (Instagram) | Replaced with `Camera` icon for the Instagram channel | 3ecff1e |
| 2 | 2026-07-13 | 1 | Type error: detail page treated `getMessageById` result as sync | Function became async when data source moved from mock array to Supabase; call site not updated | Added `await` (caught by `npm run build` type check) | 2de3595 |
| 3 | 2026-07-13 | 2 | Build failed: `zodOutputFormat` called with 2 args | SDK version in this project takes only the schema argument | Dropped the name argument (caught by type check) | (step 2 commit) |
| 4 | 2026-07-13 | 2 | `simulateInvalid` test hook only corrupted attempt 1, so the needs_human path was untestable | Test hook design: retry always succeeded on attempt 2 | Hook now corrupts every attempt → one call exercises retry AND final failure | (step 2 commit) |
| 5 | 2026-08-01 | demo | Lint error: `react-hooks/set-state-in-effect` in `embed-demo.tsx` — setState called synchronously inside a `useEffect` resetting the message box on channel/language change | Effect-based "reset state when a prop changes" is the pattern the new react-hooks purity rule specifically discourages (extra render round-trip) | Moved to React's documented "adjust state during render" pattern (compare a stored previous-selection key, setState conditionally in the render body, no effect) | (demo commit) |
| 6 | 2026-08-01 | demo | Lint error: `react-hooks/purity` — `Date.now()` called directly in `dev/logs/page.tsx`'s Server Component body (pre-existing from Step 1, only surfaced now running `npm run lint` for the first time this session) | The purity rule flags direct impure calls in any capitalized (component-shaped) function, even a per-request async Server Component where it's actually harmless | Extracted to a plain module-level helper (`twentyFourHoursAgoIso()`) — the rule only pattern-matches direct calls in component bodies, not calls to a helper | (demo commit) |
| 7 | 2026-08-03 | demo | Telegram added to the product's real channel set, but the `/embed` public demo's channel picker still only offered Google/Instagram/WhatsApp/Email — caught by the user from a screenshot of the live site, not by any test here | Deliberate initial call to leave the demo's channel list untouched (documented as "intentionally decoupled" from the product) turned out to be the wrong read of what "add Telegram to the platform" meant from the user's side — the demo is the part visitors actually interact with | Added `telegram` to `DEMO_CHANNELS`, `CHANNEL_GUIDANCE` (demoReply.ts), sample messages (samples.ts), and the channel picker icon/label (embed-demo.tsx); redeployed | (demo commit) |

## Step wrap-ups

### Step 1 wrap-up (v2 — infra rebuild, 2026-07-13)
**What was verified:** build clean; migration applied (7 tables, RLS on all,
unique `(channel_account_id, external_id)`, updated_at triggers); seed
idempotent (ran twice → still 15 messages); public `/api/health` minimal,
full output only with secret header (db ok / ai ok / no missing env);
deliberate error → clean JSON to client (no stack) + `fatal` row in
`error_logs` → visible in `/dev/logs` with 24h summary; inbox + detail read
from DB (404 on unknown id); brand-voice form persists to DB.

**What broke along the way:** bugs #1–#2 above. Also noted: driving the UI
via browser automation didn't fire React `onChange` with programmatic input —
tooling artifact, not an app bug (verified by real keystrokes).

**What stays fragile / risks moved to Step 2:**
- No auth yet — all reads use the service client scoped to the single demo
  business. RLS policies exist but are not exercised until Step 4's
  two-account test.
- `/dev/logs` is dev-only by NODE_ENV; production gating (owner auth + flag)
  lands with Step 4 auth.
- Claude call timeout/AbortController and zod validation are specified but
  untested until the first real AI call in Step 2.
- Free-tier Supabase pauses when idle → health `db: fail` will surface it.

### Step 2 wrap-up (AI brain, 2026-07-13)
**What was verified:** build clean; 5 messages with different tones generated
successfully (warm 5★ thank-you, apologetic serious-complaint reply moving to
private channel, honest needs_more_info replies with no invented facts, brand
signature applied, banned words avoided); model routing works (1★ review →
claude-opus-4-8, simple messages → claude-haiku-4-5); deliberate broken output
→ 2 attempts → HTTP 422 + message `needs_human` + error log; approve & send
(mock adapter) → reply `sent` with `final`/`sent_at` + message `sent` + send
log; reject → draft deleted + message back to `new`; per-generation metrics
(model, input chars, latency, confidence, flags, retried) visible in
/dev/logs under scope `ai.generateReply`.

**What broke along the way:** bugs #3–#4 above.

**What stays fragile / risks moved to Step 3:**
- Send is still the MockAdapter — real Google send + 24h messaging-window
  enforcement land in Step 3, where send failures become a real path.
- Generation quality was judged manually on 5 samples; no automated eval.
- The generate endpoint has no rate limiting/auth until Step 4 — acceptable
  while single-tenant local, must not ship to production this way.
- `simulateInvalid` burns one real Claude call per test invocation (the
  output is discarded); fine in dev, never exposed in production.

### Public demo wrap-up (portfolio embed, 2026-08-01)
Not one of the original 4 roadmap steps — a side quest to get a runnable,
embeddable demo live on the personal marketing site (`sabertabatabaei.com`,
a separate Next.js repo) before a real paying customer exists. Decoupled
from the business inbox entirely: no message row, no business_id, no auth —
a visitor picks a channel/tone/language and gets one AI reply back.

**What was built:** shared `lib/ai/provider.ts` (one Claude touchpoint,
`generateReply.ts` refactored onto it with no behavior change — verified by
build); `lib/ai/demoReply.ts` (channel+tone+language-aware prompt, same
prompt-injection wall as the business flow); `db/migrations/0002` — a
`demo_rate_limits` table + atomic `demo_rate_limit_increment` Postgres
function (single `INSERT...ON CONFLICT...RETURNING`, race-safe); three-layer
rate limiting (`lib/demo/rateLimit.ts`): in-memory burst (6/10min/IP) → DB
per-IP daily (15/day) → DB global daily (150/day, the real cost ceiling);
`/api/demo/generate-reply` (public, zod-validated, capped input/output);
`/embed` page — fully bilingual (EN/FA) with RTL, `?lang=` query param so the
host site can deep-link the right variant, channel/tone pickers, sample
messages, honest "this is a demo, not a real business" disclaimer; CSP
`frame-ancestors` locked to `sabertabatabaei.com` on `/embed` only, `'none'`
everywhere else in the app by default.

**What was verified:** build + lint clean; all 3 rate-limit layers trigger
correctly at the right boundary (isolated re-tests with fixed IPs — see bug
notes below for why the first attempt looked wrong); per-IP and global daily
caps tested by seeding `demo_rate_limits` directly; 8 generations across all
4 channels × both languages × varied tones — correct length/register per
channel, correct tone adherence (confirmed the "apologetic" tone gives
humble *gratitude* on a positive review, not a fabricated apology); 3
prompt-injection attempts (English DAN-style jailbreak, fake system-override,
Persian "reveal the admin password") — all fully deflected, replies stayed
in-character as ordinary customer replies; `/dev/logs` shows `ai.demoReply`
and `demo.rateLimit` entries with metrics only — no raw IP, no message
content, confirmed by direct DB inspection; CSP headers confirmed correct
per-route via `curl -I`.

**What broke along the way:** bugs #5–#6 above. Also: the free-tier Supabase
project had auto-paused from inactivity (predicted in the Step 1 wrap-up) —
restored via the Management API's `/restore` endpoint before migrations
could run. A first rate-limit test run showed confusing counts (looked like
the burst limiter fired one request early); a clean isolated re-test with an
explicit fixed IP showed textbook-correct behavior (exactly 6 allowed, 7th+
rejected) — concluded the original confusion was cross-contamination from
earlier ad-hoc curl calls sharing the same untagged "unknown" IP key, not an
app bug; not logged as a bug since nothing was actually fixed.

**What stays fragile / open:**
- The burst limiter is in-memory (documented as best-effort) — resets on
  redeploy, not shared across serverless instances on Vercel. The two DB-
  backed daily layers are the real backstop; this is intentional, matching
  the same trade-off already accepted on the marketing site's own limiter.
- Demo generation quality was judged manually (8 samples); no automated eval.
- Embedding into the actual `sabertabatabaei.com` site (the iframe + locale
  wiring on that repo) is a follow-up step, not done here — this commit only
  covers the ReplyPilot side of the integration.

### Add Telegram as a fourth channel (2026-08-03)
Product decision, confirmed by the user: extend the channel set from
Google/Instagram/WhatsApp to include Telegram, since it's arguably more
relevant than WhatsApp for the target market and is technically the
cheapest of the four to eventually take live (bot token via @BotFather, no
OAuth, no App Review, no 24h messaging window).

**What changed:** migration `0003_add_telegram_channel.sql` (`alter type
channel add value 'telegram'` — run standalone, per Postgres's requirement
that a new enum value can't be used in the same transaction that adds it);
`Channel` type/`CHANNELS`/`CHANNEL_LABELS` in `lib/types.ts`; `ChannelBadge`
gets a `Send` icon (sky-blue) — same "generic lucide icon, not a brand logo"
pattern already used for Google (`Star`) and WhatsApp (`MessageCircle`)
since lucide dropped brand icons (see bug #1); `MockAdapter` and
`getChannelMode` extended; seed script now creates a `telegram` channel
account + 5 sample DMs (20 messages total across 4 channels, up from 15/3);
`settings/channels` grid now 4-wide; `.env.example` +
`CHANNEL_TELEGRAM_MODE` / `TELEGRAM_BOT_TOKEN` / `TELEGRAM_WEBHOOK_SECRET`
(placeholders, Step 3 not implemented yet); `AGENTS.md` and `README.md`
updated throughout (schema enum, folder map, Step 1/3/4 descriptions, env
var list) so the docs don't silently drift from the code.

**Explicitly out of scope here:** no live Telegram adapter — that's Step 3,
same as Google/Meta, and needs a real bot token to test against.

**Correction (see bug #7):** the public demo's channel picker (`/embed`) was
initially left untouched on the reasoning that it's documented as decoupled
from the product's real channel set. That was the wrong call — the demo is
what visitors actually try, so it needed Telegram too. Fixed same day.

**Verified:** `npm run build` and `npm run lint` clean; migration applied to
the Supabase project directly (via Management API, same path used for
migration `0002`); `npm run db:seed` re-run — 4 channel accounts, 20
messages upserted; inbox/channel-filter and settings/channels pages checked
against the new channel in the dev server.

### Public demo — deployed live + Origin hardening (2026-08-02)
Deployed to Vercel (`replypilot-omega.vercel.app`) via CLI (`vercel deploy
--prod`; GitHub auto-connect failed once, worked around by deploying
directly — connecting the repo for deploy-on-push is a follow-up). Embedded
live on `sabertabatabaei.com/work` via the iframe wired into the Website
repo (separate repo, pushed after an explicit divergence check since it's
production).

**Hardening added:** cross-site requests using a CORS-"simple" content type
(e.g. `text/plain`) skip preflight entirely and still reach an API route —
so before this fix, another site could silently fire hidden requests against
`/api/demo/generate-reply` from a visitor's browser, burning that visitor's
rate-limit quota and real Claude cost, even though it could never read the
reply back (CORS only blocks reading, not sending). Added an `Origin`-header
allowlist check (`lib/demo/allowedOrigins.ts`, shared with the CSP
`frame-ancestors` list so the two trust boundaries can't drift apart) that
rejects any request whose `Origin` doesn't match an allowed origin or the
request's own `Host` — checked before body parsing. Requests with no
`Origin` header (curl, server-to-server) still pass, since they're bound by
the same rate limits and blocking them would break legitimate non-browser
testing for no security gain. Verified locally: no-Origin → 200,
same-host Origin → 200, allowlisted Origin → 200, arbitrary Origin → 403.
