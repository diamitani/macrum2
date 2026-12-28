-- The agent team. Agents and the work they hand in are records like everything else.
-- What an agent key may do is decided here, so it holds even if someone calls the database directly.

alter table public.macrum_records drop constraint macrum_records_kind_check;
alter table public.macrum_records add constraint macrum_records_kind_check
  check (kind in ('business', 'project', 'person', 'task', 'deal', 'note', 'expense', 'agent', 'work'));

-- A key only opens what agents work on. People, deals, notes and expenses stay out of reach.
drop policy "agent reads" on public.macrum_records;
create policy "agent reads" on public.macrum_records for select to anon
  using (kind in ('business', 'project', 'task', 'agent', 'work')
    and user_id = (select public.macrum_agent_user()));

-- Agents can hand in work but not change it afterwards, and can never touch the agent records.
drop policy "agent adds" on public.macrum_records;
create policy "agent adds" on public.macrum_records for insert to anon
  with check (kind in ('business', 'project', 'task', 'work')
    and user_id = (select public.macrum_agent_user()));
drop policy "agent changes" on public.macrum_records;
create policy "agent changes" on public.macrum_records for update to anon
  using (kind in ('business', 'project', 'task')
    and user_id = (select public.macrum_agent_user()))
  with check (kind in ('business', 'project', 'task')
    and user_id = (select public.macrum_agent_user()));

-- Agents on "Ask me first" cannot finish their tasks or mark their own work as approved.
create function public.macrum_agent_rules() returns trigger
language plpgsql set search_path = '' as $$
declare
  worker text;
  trusted boolean;
begin
  if current_user <> 'anon' then return new; end if;

  if new.kind = 'work' then
    worker := new.data ->> 'agentId';
  elsif new.kind = 'task' then
    if tg_op = 'UPDATE' and coalesce(old.data ->> 'agentId', '') <> ''
      and new.data ->> 'agentId' is distinct from old.data ->> 'agentId' then
      raise exception 'Only the owner can move a task from one agent to another.';
    end if;
    worker := new.data ->> 'agentId';
  else
    return new;
  end if;

  if coalesce(worker, '') = '' then
    if new.kind = 'work' then raise exception 'Work must name the agent that did it.'; end if;
    return new;
  end if;

  select a.data ->> 'autonomy' = 'auto' and a.data ->> 'status' = 'active' into trusted
  from public.macrum_records a
  where a.user_id = new.user_id and a.kind = 'agent' and a.id = worker;
  if trusted is null then raise exception 'That agent does not exist.'; end if;

  if new.kind = 'work' and coalesce(new.data ->> 'status', '') <> (case when trusted then 'auto' else 'waiting' end) then
    raise exception 'The owner has to approve this work.';
  end if;
  if new.kind = 'task' and not trusted and new.data ->> 'status' = 'completed'
    and (tg_op = 'INSERT' or old.data ->> 'status' is distinct from 'completed') then
    raise exception 'This agent has to submit work for approval before the task is done.';
  end if;
  return new;
end $$;
revoke all on function public.macrum_agent_rules() from public, anon, authenticated;
create trigger macrum_records_agent_rules before insert or update on public.macrum_records
  for each row execute function public.macrum_agent_rules();
