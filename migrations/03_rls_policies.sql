-- UP Web Tech — Migration 03: Supabase Row Level Security
-- Apply only after Supabase Auth users have matching rows in public.users
-- (same email, ACTIVE status, and correct role). The app currently contains
-- a demo-only client-side role switcher; this migration does NOT turn that
-- demo switcher into authentication.

begin;

-- Resolve the signed-in application user from the verified Supabase JWT email.
-- SECURITY DEFINER avoids recursive RLS checks while looking up the role map.
create or replace function public.current_app_user_id()
returns uuid
language sql
stable
security definer
set search_path = public, auth
as $$
  select u.id
  from public.users u
  where lower(u.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    and u.status::text = 'ACTIVE'
  limit 1
$$;

create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = public, auth
as $$
  select u.role::text
  from public.users u
  where lower(u.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    and u.status::text = 'ACTIVE'
  limit 1
$$;

create or replace function public.current_app_client_id()
returns uuid
language sql
stable
security definer
set search_path = public, auth
as $$
  select c.id from public.clients c
  where c.user_id = public.current_app_user_id()
  limit 1
$$;

create or replace function public.current_app_worker_id()
returns uuid
language sql
stable
security definer
set search_path = public, auth
as $$
  select w.id from public.workers w
  where w.user_id = public.current_app_user_id()
  limit 1
$$;

-- SECURITY DEFINER avoids recursive project/project_members RLS evaluation.
create or replace function public.current_app_is_project_member(target_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1 from public.project_members pm
    where pm.project_id = target_project_id
      and pm.worker_id = public.current_app_worker_id()
  )
$$;

revoke all on function public.current_app_user_id() from public, anon;
revoke all on function public.current_app_role() from public, anon;
revoke all on function public.current_app_client_id() from public, anon;
revoke all on function public.current_app_worker_id() from public, anon;
revoke all on function public.current_app_is_project_member(uuid) from public, anon;
grant execute on function public.current_app_user_id() to authenticated;
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.current_app_client_id() to authenticated;
grant execute on function public.current_app_worker_id() to authenticated;
grant execute on function public.current_app_is_project_member(uuid) to authenticated;

-- RLS is default-deny: tables have no access for anon, and authenticated
-- users receive only the policies explicitly declared below.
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

-- Users and team/client directory
create policy users_read_self_or_admin on public.users
for select to authenticated
using (id = public.current_app_user_id() or public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));
create policy users_admin_write on public.users
for all to authenticated
using (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'))
with check (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));

create policy clients_admin_all on public.clients
for all to authenticated
using (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'))
with check (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));
create policy clients_read_own on public.clients
for select to authenticated
using (user_id = public.current_app_user_id());

create policy workers_admin_all on public.workers
for all to authenticated
using (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'))
with check (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));
create policy workers_read_self on public.workers
for select to authenticated
using (user_id = public.current_app_user_id());

-- Service catalogue is visible to signed-in users; only admins can change it.
create policy services_read_authenticated on public.services
for select to authenticated
using (status = 'ACTIVE' or public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));
create policy services_admin_write on public.services
for all to authenticated
using (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'))
with check (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));

-- Projects and membership
create policy projects_admin_all on public.projects
for all to authenticated
using (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'))
with check (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));
create policy projects_client_read on public.projects
for select to authenticated
using (client_id = public.current_app_client_id());
create policy projects_worker_read on public.projects
for select to authenticated
using (
  assigned_worker_id = public.current_app_worker_id()
  or public.current_app_is_project_member(projects.id)
);

create policy project_members_admin_all on public.project_members
for all to authenticated
using (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'))
with check (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));
create policy project_members_worker_read on public.project_members
for select to authenticated
using (worker_id = public.current_app_worker_id());
create policy project_members_client_read on public.project_members
for select to authenticated
using (exists (
  select 1 from public.projects p
  where p.id = project_members.project_id
    and p.client_id = public.current_app_client_id()
));

-- Tasks: assigned workers can update only while the resulting row remains
-- assigned to them; clients get read-only visibility for their own projects.
create policy tasks_admin_all on public.tasks
for all to authenticated
using (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'))
with check (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));
create policy tasks_worker_read_update on public.tasks
for all to authenticated
using (assigned_worker_id = public.current_app_worker_id())
with check (assigned_worker_id = public.current_app_worker_id());
create policy tasks_client_read on public.tasks
for select to authenticated
using (exists (
  select 1 from public.projects p
  where p.id = tasks.project_id
    and p.client_id = public.current_app_client_id()
));

-- Project detail tables: client and assigned-worker reads, admin management.
create policy milestones_admin_all on public.milestones
for all to authenticated
using (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'))
with check (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));
create policy milestones_project_read on public.milestones
for select to authenticated
using (exists (
  select 1 from public.projects p
  where p.id = milestones.project_id
    and (p.client_id = public.current_app_client_id()
      or p.assigned_worker_id = public.current_app_worker_id())
));

create policy requirements_admin_all on public.requirements
for all to authenticated
using (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'))
with check (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));
create policy requirements_project_read on public.requirements
for select to authenticated
using (exists (
  select 1 from public.projects p
  where p.id = requirements.project_id
    and (p.client_id = public.current_app_client_id()
      or p.assigned_worker_id = public.current_app_worker_id())
));
create policy requirements_client_insert on public.requirements
for insert to authenticated
with check (
  created_by = public.current_app_user_id()
  and exists (
    select 1 from public.projects p
    where p.id = requirements.project_id
      and p.client_id = public.current_app_client_id()
  )
);

create policy revisions_admin_all on public.revisions
for all to authenticated
using (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'))
with check (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));
create policy revisions_project_read on public.revisions
for select to authenticated
using (exists (
  select 1 from public.projects p
  where p.id = revisions.project_id
    and (p.client_id = public.current_app_client_id()
      or p.assigned_worker_id = public.current_app_worker_id())
));
create policy revisions_client_insert on public.revisions
for insert to authenticated
with check (
  requested_by = public.current_app_user_id()
  and exists (
    select 1 from public.projects p
    where p.id = revisions.project_id
      and p.client_id = public.current_app_client_id()
  )
);

-- File visibility follows the owning project and explicit visibility flag.
create policy files_admin_all on public.files
for all to authenticated
using (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'))
with check (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));
create policy files_project_read on public.files
for select to authenticated
using (
  visibility = 'PUBLIC'
  or exists (
    select 1 from public.projects p
    where p.id = files.project_id
      and (
        (p.client_id = public.current_app_client_id() and files.visibility = 'CLIENT_VISIBLE')
        or (p.assigned_worker_id = public.current_app_worker_id() and files.visibility in ('INTERNAL', 'WORKER_VISIBLE'))
      )
  )
);

-- Billing and payments: clients can view only their own records.
create policy invoices_admin_all on public.invoices
for all to authenticated
using (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'))
with check (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));
create policy invoices_client_read on public.invoices
for select to authenticated
using (client_id = public.current_app_client_id());

create policy payments_admin_all on public.payments
for all to authenticated
using (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'))
with check (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));
create policy payments_client_read on public.payments
for select to authenticated
using (exists (
  select 1 from public.invoices i
  where i.id = payments.invoice_id
    and i.client_id = public.current_app_client_id()
));

-- Financial expenses and audit log are admin-only.
create policy expenses_admin_all on public.expenses
for all to authenticated
using (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'))
with check (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));
create policy activity_logs_admin_read on public.activity_logs
for select to authenticated
using (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));
create policy activity_logs_admin_insert on public.activity_logs
for insert to authenticated
with check (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));

-- Direct messages and notifications are scoped to their recipient/sender.
create policy messages_admin_all on public.messages
for all to authenticated
using (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'))
with check (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));
create policy messages_participant_read on public.messages
for select to authenticated
using (
  sender_id = public.current_app_user_id()
  or receiver_id = public.current_app_user_id()
);
create policy messages_sender_insert on public.messages
for insert to authenticated
with check (sender_id = public.current_app_user_id());
create policy messages_receiver_update on public.messages
for update to authenticated
using (receiver_id = public.current_app_user_id())
with check (receiver_id = public.current_app_user_id());

create policy notifications_admin_all on public.notifications
for all to authenticated
using (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'))
with check (public.current_app_role() in ('SUPER_ADMIN', 'ADMIN'));
create policy notifications_read_own on public.notifications
for select to authenticated
using (user_id = public.current_app_user_id());
create policy notifications_update_own on public.notifications
for update to authenticated
using (user_id = public.current_app_user_id())
with check (user_id = public.current_app_user_id());

commit;
