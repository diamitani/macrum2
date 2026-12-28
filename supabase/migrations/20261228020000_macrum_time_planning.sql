-- Goals, the time plan, and calendar settings are records like everything else.
alter table public.macrum_records drop constraint macrum_records_kind_check;
alter table public.macrum_records add constraint macrum_records_kind_check
  check (kind in ('business', 'project', 'person', 'task', 'deal', 'note', 'expense', 'agent', 'work',
    'goal', 'schedule', 'calendar'));

-- Agent keys may read goals and planned blocks. 'calendar' holds private calendar addresses and stays closed.
drop policy "agent reads" on public.macrum_records;
create policy "agent reads" on public.macrum_records for select to anon
  using (kind in ('business', 'project', 'task', 'agent', 'work', 'goal', 'schedule')
    and user_id = (select public.macrum_agent_user()));

-- They may add a goal, but not change one or touch the plan.
drop policy "agent adds" on public.macrum_records;
create policy "agent adds" on public.macrum_records for insert to anon
  with check (kind in ('business', 'project', 'task', 'work', 'goal')
    and user_id = (select public.macrum_agent_user()));
