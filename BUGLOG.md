# ReplyPilot — Bug Log

Every bug found during development or testing gets a row **before** it is
fixed. At the end of each step, add a wrap-up section.

| # | Date | Step | Bug | Root cause | Fix | Commit |
|---|------|------|-----|-----------|-----|--------|
| 1 | 2026-07-12 | 1 | Build failed: `Export Instagram doesn't exist in lucide-react` | lucide-react ≥1.x removed brand icons (Instagram) | Replaced with `Camera` icon for the Instagram channel | 3ecff1e |
| 2 | 2026-07-13 | 1 | Type error: detail page treated `getMessageById` result as sync | Function became async when data source moved from mock array to Supabase; call site not updated | Added `await` (caught by `npm run build` type check) | 2de3595 |
| 3 | 2026-07-13 | 2 | Build failed: `zodOutputFormat` called with 2 args | SDK version in this project takes only the schema argument | Dropped the name argument (caught by type check) | (step 2 commit) |
| 4 | 2026-07-13 | 2 | `simulateInvalid` test hook only corrupted attempt 1, so the needs_human path was untestable | Test hook design: retry always succeeded on attempt 2 | Hook now corrupts every attempt → one call exercises retry AND final failure | (step 2 commit) |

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
