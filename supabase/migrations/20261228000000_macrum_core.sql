-- Macrum core. Lives in a shared Supabase project, so every object starts with macrum_.
-- Access model:
--   signed-in person  -> only rows where user_id is their own
--   agent (Claude)    -> anon role plus an x-macrum-key header matching an active key
--   client status link-> anon role plus an x-macrum-share header matching an active link

create table public.macrum_records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('business', 'project', 'person', 'task', 'deal', 'note', 'expense')),
  id text not null check (char_length(id) between 1 and 100),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 200000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);

create table public.macrum_agent_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  key_hint text not null check (char_length(key_hint) <= 12),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index macrum_agent_keys_user on public.macrum_agent_keys (user_id);

create table public.macrum_agent_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  key_id uuid not null references public.macrum_agent_keys (id) on delete cascade,
  action text not null check (char_length(action) <= 60),
  summary text not null check (char_length(summary) <= 500),
  created_at timestamptz not null default now()
);
create index macrum_agent_log_user on public.macrum_agent_log (user_id, created_at desc);
create index macrum_agent_log_key on public.macrum_agent_log (key_id);

create table public.macrum_shares (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  business_id text not null,
  token text not null unique check (char_length(token) between 32 and 100),
  snapshot jsonb not null check (pg_column_size(snapshot) < 200000),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  published_at timestamptz not null default now(),
  unique (user_id, business_id)
);

create table public.macrum_leads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  company text check (char_length(company) <= 160),
  interest text not null check (interest in ('pro', 'setup', 'question')),
  message text check (char_length(message) <= 4000),
  created_at timestamptz not null default now()
);

create function public.macrum_header(name text) returns text
language sql stable set search_path = '' as $$
  select nullif(nullif(current_setting('request.headers', true), '')::json ->> name, '')
$$;

-- Runs as the caller: the RLS policy on macrum_agent_keys only reveals the key that was presented.
create function public.macrum_agent_user() returns uuid
language sql stable set search_path = '' as $$
  select k.user_id from public.macrum_agent_keys k
  where k.key_hash = encode(sha256(convert_to(public.macrum_header('x-macrum-key'), 'utf8')), 'hex')
    and k.revoked_at is null
$$;

create function public.macrum_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger macrum_records_touch before update on public.macrum_records
  for each row execute function public.macrum_touch();

alter table public.macrum_records enable row level security;
alter table public.macrum_agent_keys enable row level security;
alter table public.macrum_agent_log enable row level security;
alter table public.macrum_shares enable row level security;
alter table public.macrum_leads enable row level security;

revoke all on public.macrum_records, public.macrum_agent_keys, public.macrum_agent_log,
  public.macrum_shares, public.macrum_leads from anon, authenticated;
revoke all on function public.macrum_touch() from public, anon, authenticated;

grant select, insert, update, delete on public.macrum_records to authenticated;
grant select, insert, delete on public.macrum_agent_keys to authenticated;
grant update (revoked_at) on public.macrum_agent_keys to authenticated;
grant select on public.macrum_agent_log to authenticated;
grant select, insert, update, delete on public.macrum_shares to authenticated;
grant insert (name, email, company, interest, message) on public.macrum_leads to anon, authenticated;

-- Agents can add and change records. They can never delete.
grant select, insert, update on public.macrum_records to anon;
grant select (id, user_id, key_hash, revoked_at) on public.macrum_agent_keys to anon;
grant insert (user_id, key_id, action, summary) on public.macrum_agent_log to anon;
grant select (token, snapshot, published_at, active) on public.macrum_shares to anon;

create policy "own records" on public.macrum_records for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own keys" on public.macrum_agent_keys for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own agent log" on public.macrum_agent_log for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "own shares" on public.macrum_shares for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "presented key" on public.macrum_agent_keys for select to anon
  using (revoked_at is null
    and key_hash = (select encode(sha256(convert_to(public.macrum_header('x-macrum-key'), 'utf8')), 'hex')));
create policy "agent reads" on public.macrum_records for select to anon
  using (user_id = (select public.macrum_agent_user()));
create policy "agent adds" on public.macrum_records for insert to anon
  with check (user_id = (select public.macrum_agent_user()));
create policy "agent changes" on public.macrum_records for update to anon
  using (user_id = (select public.macrum_agent_user()))
  with check (user_id = (select public.macrum_agent_user()));
create policy "agent logs" on public.macrum_agent_log for insert to anon
  with check (user_id = (select public.macrum_agent_user())
    and key_id in (select k.id from public.macrum_agent_keys k));
create policy "open link" on public.macrum_shares for select to anon
  using (active and token = (select public.macrum_header('x-macrum-share')));
create policy "anyone can write in" on public.macrum_leads for insert to anon, authenticated
  with check (true);

-- Register Macrum with the shared sign-up trigger, which tags each new user with their product.
insert into master.platforms (platform_key, name, schema_name) values ('macrum', 'Macrum', 'public')
  on conflict (platform_key) do nothing;
