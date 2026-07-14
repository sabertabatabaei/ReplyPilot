# ReplyPilot — Bug Log

Every bug found during development or testing gets a row **before** it is
fixed. At the end of each step, add a wrap-up section.

| # | Date | Step | Bug | Root cause | Fix | Commit |
|---|------|------|-----|-----------|-----|--------|
| 1 | 2026-07-12 | 1 | Build failed: `Export Instagram doesn't exist in lucide-react` | lucide-react ≥1.x removed brand icons (Instagram) | Replaced with `Camera` icon for the Instagram channel | 3ecff1e |
| 2 | 2026-07-13 | 1 | Type error: detail page treated `getMessageById` result as sync | Function became async when data source moved from mock array to Supabase; call site not updated | Added `await` (caught by `npm run build` type check) | (step 1 v2 commit) |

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
