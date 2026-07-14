-- ReplyPilot — initial schema (Step 1)
-- Every table gets RLS in the same migration that creates it (rule: security
-- from day one). error_logs is server-only: RLS enabled, no policies.

-- ---------- enums ----------
create type public.channel as enum ('google', 'instagram', 'whatsapp');
create type public.message_type as enum ('review', 'dm');
create type public.message_status as enum
  ('new', 'drafted', 'approved', 'sent', 'ignored', 'needs_human');
create type public.channel_account_status as enum
  ('connected', 'disconnected', 'error');
create type public.reply_generated_by as enum ('ai', 'human');
create type public.reply_send_status as enum ('pending', 'sent', 'failed');
create type public.log_level as enum ('debug', 'info', 'warn', 'error', 'fatal');

-- ---------- updated_at trigger ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- businesses ----------
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  plan text not null default 'starter',
  stripe_customer_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index businesses_owner_idx on public.businesses (owner_id);
create trigger businesses_updated_at before update on public.businesses
  for each row execute function public.set_updated_at();

alter table public.businesses enable row level security;
create policy "owner full access" on public.businesses
  for all using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Helper predicate reused by all tenant tables.
-- (Inline subquery instead of a function keeps the planner simple.)

-- ---------- channel_accounts ----------
create table public.channel_accounts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  channel public.channel not null,
  external_id text not null,
  access_token_encrypted text,
  refresh_token_encrypted text,
  status public.channel_account_status not null default 'connected',
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, channel, external_id)
);
create index channel_accounts_business_idx on public.channel_accounts (business_id);
create trigger channel_accounts_updated_at before update on public.channel_accounts
  for each row execute function public.set_updated_at();

alter table public.channel_accounts enable row level security;
create policy "tenant access" on public.channel_accounts
  for all using (business_id in
    (select id from public.businesses where owner_id = (select auth.uid())))
  with check (business_id in
    (select id from public.businesses where owner_id = (select auth.uid())));

-- ---------- brand_voice_profiles ----------
create table public.brand_voice_profiles (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null unique references public.businesses (id) on delete cascade,
  tone_description text not null default '',
  sample_replies jsonb not null default '[]'::jsonb,
  language text not null default 'en',
  signature text not null default '',
  do_not_say text[] not null default '{}',
  updated_at timestamptz not null default now()
);
create trigger brand_voice_profiles_updated_at before update on public.brand_voice_profiles
  for each row execute function public.set_updated_at();

alter table public.brand_voice_profiles enable row level security;
create policy "tenant access" on public.brand_voice_profiles
  for all using (business_id in
    (select id from public.businesses where owner_id = (select auth.uid())))
  with check (business_id in
    (select id from public.businesses where owner_id = (select auth.uid())));

-- ---------- messages ----------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  channel_account_id uuid not null references public.channel_accounts (id) on delete cascade,
  channel public.channel not null,
  type public.message_type not null,
  external_id text not null,
  author_name text not null,
  content text not null,
  rating int check (rating between 1 and 5),
  received_at timestamptz not null,
  status public.message_status not null default 'new',
  deleted_at timestamptz,             -- soft delete: source review removed
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (channel_account_id, external_id)   -- idempotent polling upsert target
);
create index messages_inbox_idx on public.messages
  (business_id, status, received_at desc);
create trigger messages_updated_at before update on public.messages
  for each row execute function public.set_updated_at();

alter table public.messages enable row level security;
create policy "tenant access" on public.messages
  for all using (business_id in
    (select id from public.businesses where owner_id = (select auth.uid())))
  with check (business_id in
    (select id from public.businesses where owner_id = (select auth.uid())));

-- ---------- replies ----------
create table public.replies (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  draft text not null,
  final text,
  generated_by public.reply_generated_by not null,
  edited boolean not null default false,
  sent_at timestamptz,
  send_status public.reply_send_status not null default 'pending',
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index replies_message_idx on public.replies (message_id);
create index replies_business_idx on public.replies (business_id);
create trigger replies_updated_at before update on public.replies
  for each row execute function public.set_updated_at();

alter table public.replies enable row level security;
create policy "tenant access" on public.replies
  for all using (business_id in
    (select id from public.businesses where owner_id = (select auth.uid())))
  with check (business_id in
    (select id from public.businesses where owner_id = (select auth.uid())));

-- ---------- settings ----------
create table public.settings (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  auto_send boolean not null default false,
  auto_send_min_rating int not null default 4 check (auto_send_min_rating between 1 and 5),
  notify_email boolean not null default true,
  updated_at timestamptz not null default now()
);
create trigger settings_updated_at before update on public.settings
  for each row execute function public.set_updated_at();

alter table public.settings enable row level security;
create policy "tenant access" on public.settings
  for all using (business_id in
    (select id from public.businesses where owner_id = (select auth.uid())))
  with check (business_id in
    (select id from public.businesses where owner_id = (select auth.uid())));

-- ---------- error_logs (server-only) ----------
create table public.error_logs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses (id) on delete set null,
  level public.log_level not null,
  stage text not null default 'runtime',
  scope text not null,
  message text not null,
  stack text,
  context jsonb,
  created_at timestamptz not null default now()
);
create index error_logs_created_idx on public.error_logs (created_at desc);
create index error_logs_scope_idx on public.error_logs (scope);

-- RLS enabled with NO policies: only the service role (which bypasses RLS)
-- can read or write. Client-side access is impossible by design.
alter table public.error_logs enable row level security;
