-- UP Web Tech — Phase 3: database-level tenant and role isolation
-- Apply after migrations/01_initial_schema.sql in Supabase SQL Editor.
-- This migration intentionally does not enable payment initiation, wallet, payout,
-- transfer, or client-side payment writes.

begin;

-- Resolve the signed-in account's role without recursively invoking users RLS.
create or replace function public.current_app_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select u.role
  from public.users as u
  where u.id = (select auth.uid())
    and u.status = 'ACTIVE'::public.user_status
  limit 1
$$;

create or replace function public.is_upwt_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    public.current_app_role() in ('SUPER_ADMIN'::public.user_role, 'ADMIN'::public.user_role),
    false
  )
$$;

-- Check project membership in a SECURITY DEFINER function so policies do not
-- depend on a caller having broad SELECT access to clients/workers/project_members.
create or replace function public.can_access_upwt_project(target_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.is_upwt_admin()
    or exists (
      select 1
      from public.projects p
      join public.clients c on c.id = p.client_id
      where p.id = target_project_id
        and c.user_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.projects p
      join public.workers w on w.id = p.assigned_worker_id
      where p.id = target_project_id
        and w.user_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.project_members pm
      join public.workers w on w.id = pm.worker_id
      where pm.project_id = target_project_id
        and w.user_id = (select auth.uid())
    )
$$;

revoke all on function public.current_app_role() from public;
revoke all on function public.is_upwt_admin() from public;
revoke all on function public.can_access_upwt_project(uuid) from public;
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.is_upwt_admin() to authenticated;
grant execute on function public.can_access_upwt_project(uuid) to authenticated;

-- Enable RLS on every business table in the initial schema.
alter table public.users enable row level security;
alter table public.clients enable row level security;
alter table public.workers enable row level security;
alter table public.services enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.tasks enable row level security;
alter table public.milestones enable row level security;
alter table public.requirements enable row level security;
alter table public.revisions enable row level security;
alter table public.files enable row level security;
alter table public.invoices enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;

-- Users: a person can read only their own profile; admins manage all profiles.
create policy users_select_self_or_admin on public.users
for select to authenticated
using (id = (select auth.uid()) or (select public.is_upwt_admin()));
create policy users_admin_manage on public.users
for all to authenticated
using ((select public.is_upwt_admin()))
with check ((select public.is_upwt_admin()));

-- Client and worker directories are private; accounts can see only their own record.
create policy clients_select_self_or_admin on public.clients
for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_upwt_admin()));
create policy clients_admin_manage on public.clients
for all to authenticated
using ((select public.is_upwt_admin()))
with check ((select public.is_upwt_admin()));

create policy workers_select_self_or_admin on public.workers
for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_upwt_admin()));
create policy workers_admin_manage on public.workers
for all to authenticated
using ((select public.is_upwt_admin()))
with check ((select public.is_upwt_admin()));

-- Service catalogue is visible to signed-in accounts; only admins may change it.
create policy services_authenticated_read on public.services
for select to authenticated using (true);
create policy services_admin_manage on public.services
for all to authenticated
using ((select public.is_upwt_admin()))
with check ((select public.is_upwt_admin()));

-- Projects are visible only to their client, assigned worker/project members, or admins.
create policy projects_select_participants on public.projects
for select to authenticated
using ((select public.can_access_upwt_project(id)));
create policy projects_admin_manage on public.projects
for all to authenticated
using ((select public.is_upwt_admin()))
with check ((select public.is_upwt_admin()));

create policy project_members_select_project_participants on public.project_members
for select to authenticated
using ((select public.can_access_upwt_project(project_id)));
create policy project_members_admin_manage on public.project_members
for all to authenticated
using ((select public.is_upwt_admin()))
with check ((select public.is_upwt_admin()));

create policy tasks_select_project_participants on public.tasks
for select to authenticated
using ((select public.can_access_upwt_project(project_id)));
create policy tasks_worker_update_assigned on public.tasks
for update to authenticated
using (
  (select public.can_access_upwt_project(project_id))
  and assigned_worker_id in (
    select w.id from public.workers w where w.user_id = (select auth.uid())
  )
)
with check (
  (select public.can_access_upwt_project(project_id))
  and assigned_worker_id in (
    select w.id from public.workers w where w.user_id = (select auth.uid())
  )
);
create policy tasks_admin_manage on public.tasks
for all to authenticated
using ((select public.is_upwt_admin()))
with check ((select public.is_upwt_admin()));

create policy milestones_select_project_participants on public.milestones
for select to authenticated
using ((select public.can_access_upwt_project(project_id)));
create policy milestones_admin_manage on public.milestones
for all to authenticated
using ((select public.is_upwt_admin()))
with check ((select public.is_upwt_admin()));

create policy requirements_select_project_participants on public.requirements
for select to authenticated
using ((select public.can_access_upwt_project(project_id)));
create policy requirements_client_create on public.requirements
for insert to authenticated
with check (
  created_by = (select auth.uid())
  and (select public.current_app_role()) = 'CLIENT'::public.user_role
  and (select public.can_access_upwt_project(project_id))
);
create policy requirements_admin_manage on public.requirements
for all to authenticated
using ((select public.is_upwt_admin()))
with check ((select public.is_upwt_admin()));

create policy revisions_select_project_participants on public.revisions
for select to authenticated
using ((select public.can_access_upwt_project(project_id)));
create policy revisions_client_create on public.revisions
for insert to authenticated
with check (
  requested_by = (select auth.uid())
  and (select public.current_app_role()) = 'CLIENT'::public.user_role
  and (select public.can_access_upwt_project(project_id))
);
create policy revisions_admin_manage on public.revisions
for all to authenticated
using ((select public.is_upwt_admin()))
with check ((select public.is_upwt_admin()));

-- Files: visibility is additionally constrained by project membership.
create policy files_select_by_visibility on public.files
for select to authenticated
using (
  (select public.is_upwt_admin())
  or (
    project_id is not null
    and (select public.can_access_upwt_project(project_id))
    and (
      visibility = 'CLIENT_VISIBLE'::public.file_visibility
      and exists (
        select 1 from public.projects p
        join public.clients c on c.id = p.client_id
        where p.id = files.project_id and c.user_id = (select auth.uid())
      )
      or visibility = 'WORKER_VISIBLE'::public.file_visibility
      and (
        exists (
          select 1 from public.projects p
          join public.workers w on w.id = p.assigned_worker_id
          where p.id = files.project_id and w.user_id = (select auth.uid())
        )
        or exists (
          select 1 from public.project_members pm
          join public.workers w on w.id = pm.worker_id
          where pm.project_id = files.project_id and w.user_id = (select auth.uid())
        )
      )
    )
  )
);
create policy files_admin_manage on public.files
for all to authenticated
using ((select public.is_upwt_admin()))
with check ((select public.is_upwt_admin()));

-- Financial records are read-only to the related client. Only admins can mutate.
create policy invoices_select_client_or_admin on public.invoices
for select to authenticated
using (
  (select public.is_upwt_admin())
  or exists (
    select 1 from public.clients c
    where c.id = invoices.client_id and c.user_id = (select auth.uid())
  )
);
create policy invoices_admin_manage on public.invoices
for all to authenticated
using ((select public.is_upwt_admin()))
with check ((select public.is_upwt_admin()));

create policy payments_select_invoice_client_or_admin on public.payments
for select to authenticated
using (
  (select public.is_upwt_admin())
  or exists (
    select 1
    from public.invoices i
    join public.clients c on c.id = i.client_id
    where i.id = payments.invoice_id
      and c.user_id = (select auth.uid())
  )
);
create policy payments_admin_manage on public.payments
for all to authenticated
using ((select public.is_upwt_admin()))
with check ((select public.is_upwt_admin()));

create policy expenses_admin_only on public.expenses
for all to authenticated
using ((select public.is_upwt_admin()))
with check ((select public.is_upwt_admin()));

-- Messages: only sender/receiver and participants in the linked project can read.
create policy messages_select_participants on public.messages
for select to authenticated
using (
  sender_id = (select auth.uid())
  or receiver_id = (select auth.uid())
  or (project_id is not null and (select public.can_access_upwt_project(project_id)))
);
create policy messages_insert_as_sender on public.messages
for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and (
    project_id is null
    or (select public.can_access_upwt_project(project_id))
  )
);
create policy messages_admin_manage on public.messages
for all to authenticated
using ((select public.is_upwt_admin()))
with check ((select public.is_upwt_admin()));

create policy notifications_select_own_or_admin on public.notifications
for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_upwt_admin()));
create policy notifications_admin_manage on public.notifications
for all to authenticated
using ((select public.is_upwt_admin()))
with check ((select public.is_upwt_admin()));

create policy activity_logs_admin_only on public.activity_logs
for all to authenticated
using ((select public.is_upwt_admin()))
with check ((select public.is_upwt_admin()));

commit;
