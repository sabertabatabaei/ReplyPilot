-- ReplyPilot — public demo rate limiting.
-- Backs the /api/demo/generate-reply route (no auth, no business_id — this
-- is intentionally NOT a tenant table). Two scopes share one table:
--   'ip'     — per-visitor daily ceiling (IP is SHA-256 hashed, never stored raw)
--   'global' — platform-wide daily ceiling, the hard cost cap regardless of
--              how many distinct visitors show up
-- Same pattern as error_logs: RLS enabled, zero policies — reachable only
-- via the server-side service role.

create table public.demo_rate_limits (
  id uuid primary key default gen_random_uuid(),
  scope text not null check (scope in ('ip', 'global')),
  key text not null,          -- sha256(ip) for scope='ip'; literal 'global' otherwise
  day date not null,
  count int not null default 0,
  updated_at timestamptz not null default now(),
  unique (scope, key, day)
);
create index demo_rate_limits_day_idx on public.demo_rate_limits (day);

alter table public.demo_rate_limits enable row level security;

-- Atomic check-and-increment: a single INSERT ... ON CONFLICT DO UPDATE
-- RETURNING is one statement, so concurrent requests at the boundary can't
-- race past the limit the way a separate select-then-insert would.
create or replace function public.demo_rate_limit_increment(
  p_scope text,
  p_key text,
  p_limit int
) returns table(count int, allowed boolean)
language plpgsql
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
  v_count int;
begin
  insert into public.demo_rate_limits (scope, key, day, count)
  values (p_scope, p_key, v_day, 1)
  on conflict (scope, key, day)
  do update set count = public.demo_rate_limits.count + 1, updated_at = now()
  returning public.demo_rate_limits.count into v_count;

  return query select v_count, (v_count <= p_limit);
end;
$$;
