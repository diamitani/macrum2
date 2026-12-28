-- Inbound CRM webhooks. A key identifies the owner; payloads wait in an inbox
-- until the signed-in app writes them into that person's records.

create table public.macrum_crm_hooks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  key_hint text not null check (char_length(key_hint) <= 12),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index macrum_crm_hooks_user on public.macrum_crm_hooks (user_id);

create table public.macrum_crm_inbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  hook_id uuid not null references public.macrum_crm_hooks (id) on delete cascade,
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) < 50000),
  created_at timestamptz not null default now(),
  consumed_at timestamptz
);
create index macrum_crm_inbox_user on public.macrum_crm_inbox (user_id, created_at desc);

alter table public.macrum_crm_hooks enable row level security;
alter table public.macrum_crm_inbox enable row level security;

revoke all on public.macrum_crm_hooks, public.macrum_crm_inbox from anon, authenticated;
grant select, insert, delete on public.macrum_crm_hooks to authenticated;
grant update (revoked_at) on public.macrum_crm_hooks to authenticated;
grant select, update (consumed_at) on public.macrum_crm_inbox to authenticated;
grant select (id, user_id, key_hash, revoked_at) on public.macrum_crm_hooks to anon;
grant insert (user_id, hook_id, payload) on public.macrum_crm_inbox to anon;

create policy "own crm hooks" on public.macrum_crm_hooks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own crm inbox" on public.macrum_crm_inbox for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "consume own crm inbox" on public.macrum_crm_inbox for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "presented crm key" on public.macrum_crm_hooks for select to anon
  using (revoked_at is null
    and key_hash = (select encode(sha256(convert_to(public.macrum_header('x-macrum-crm-key'), 'utf8')), 'hex')));
create policy "crm hook writes inbox" on public.macrum_crm_inbox for insert to anon
  with check (
    hook_id in (
      select h.id from public.macrum_crm_hooks h
      where h.revoked_at is null
        and h.key_hash = (select encode(sha256(convert_to(public.macrum_header('x-macrum-crm-key'), 'utf8')), 'hex'))
        and h.user_id = macrum_crm_inbox.user_id
    )
  );
