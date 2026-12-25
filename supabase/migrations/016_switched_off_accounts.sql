-- ============================================================
-- 016 — A switched-off account sees and changes nothing
-- Team members > "Switch off" only stopped super admin rights. The
-- person could still sign in and read, add, change and delete
-- customers, projects, invoices and expenses, because those policies
-- ask whether somebody is signed in, not whether the account is on.
--
-- Every one of those policies already ends in
-- `and not is_inventory_user()` (migration 013). So that function now
-- answers "is this person outside the team?": true for a stores
-- account, a switched-off account and an account without a profile.
-- Active super admins and members notice nothing.
-- Safe to run more than once.
-- ============================================================

create or replace function public.is_inventory_user()
returns boolean language sql stable security definer set search_path = public as $$
  select not exists (
    select 1 from public.profiles
     where id = auth.uid() and active and role in ('super_admin', 'member'))
$$;
comment on function public.is_inventory_user() is
  'True for everybody who may not see projects, customers and money: stores accounts, switched-off accounts, no profile. The name is older than the last two.';

-- A switched-off person may still read their own row, so that the app can tell them why it is empty.
drop policy if exists "auth read profiles" on public.profiles;
create policy "auth read profiles" on public.profiles for select
  using (id = auth.uid() or (select public.inv_role()) is not null);
drop policy if exists "self update profile" on public.profiles;
create policy "self update profile" on public.profiles for update
  using (id = auth.uid() and (select public.inv_role()) is not null)
  with check (id = auth.uid());

-- These two run as the owner and so skip the policies. Anybody signed in could move a task
-- whose id they knew or use up invoice numbers.
create or replace function public.next_invoice_number()
returns text language plpgsql security definer set search_path = public as $$
declare next_n integer;
begin
  if auth.uid() is not null and public.is_inventory_user() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.org_counters
    set invoice_seq = invoice_seq + 1, updated_at = now()
    where id = 1
  returning invoice_seq into next_n;
  return 'INV-' || lpad(next_n::text, 4, '0');
end $$;

create or replace function public.move_task(
  p_task_id uuid, p_new_column_id uuid, p_new_position integer
) returns void language plpgsql security definer set search_path = public as $$
declare t record;
begin
  if public.is_inventory_user() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into t from public.tasks where id = p_task_id for update;
  if t is null then raise exception 'task not found'; end if;
  -- A task stays in its project.
  if not exists (select 1 from public.task_columns where id = p_new_column_id and project_id = t.project_id) then
    raise exception 'That column belongs to another project.';
  end if;
  -- p_new_position is the position of the task it goes in front of, or one more than the last one.
  update public.tasks set position = position + 1
    where column_id = p_new_column_id and position >= p_new_position and id <> p_task_id;
  if t.column_id <> p_new_column_id then
    update public.tasks set position = position - 1
      where column_id = t.column_id and position > t.position;
  end if;
  update public.tasks
    set column_id = p_new_column_id, position = p_new_position, updated_at = now()
    where id = p_task_id;
  insert into public.task_activity (task_id, actor_id, kind, payload)
  values (p_task_id, auth.uid(), 'moved',
          jsonb_build_object('from_column', t.column_id, 'to_column', p_new_column_id,
                             'from_position', t.position, 'to_position', p_new_position));
end $$;

revoke execute on function public.next_invoice_number() from public, anon;
revoke execute on function public.move_task(uuid, uuid, integer) from public, anon;
grant execute on function public.next_invoice_number() to authenticated, service_role;
grant execute on function public.move_task(uuid, uuid, integer) to authenticated, service_role;

-- "Today" on a paid salary is the day in Sri Lanka. The server's own day only starts at 5:30 in the morning here.
alter function public.pay_salary(uuid) set timezone to 'Asia/Colombo';

notify pgrst, 'reload schema';
