-- UP Web Tech — Migration 04: bind application profiles to Supabase Auth UUIDs
-- Apply after migrations 01 and 03, first on a disposable Supabase project.
-- Provision/link Auth users through a trusted admin process; never let a user
-- choose or update their own role or auth_user_id from the browser.

begin;

alter table public.users
  add column if not exists auth_user_id uuid
  references auth.users(id) on delete cascade;

create unique index if not exists users_auth_user_id_unique
  on public.users(auth_user_id)
  where auth_user_id is not null;

-- Replace the email-based identity lookup from migration 03. The verified
-- Supabase subject (auth.uid()) is the stable identity key; email is mutable.
create or replace function public.current_app_user_id()
returns uuid
language sql
stable
security definer
set search_path = public, auth
as $$
  select u.id
  from public.users u
  where u.auth_user_id = auth.uid()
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
  where u.auth_user_id = auth.uid()
    and u.status::text = 'ACTIVE'
  limit 1
$$;

revoke all on function public.current_app_user_id() from public, anon;
revoke all on function public.current_app_role() from public, anon;
grant execute on function public.current_app_user_id() to authenticated;
grant execute on function public.current_app_role() to authenticated;

comment on column public.users.auth_user_id is
  'Supabase Auth identity UUID. Set only by a trusted provisioning/admin process; never client writable.';

commit;

-- Rollout:
-- 1. Create each account in Supabase Auth using a trusted admin workflow.
-- 2. Link auth.users.id to the matching public.users.auth_user_id from a
--    server-side/service-role process; preserve the app role from trusted data.
-- 3. Test admin, worker, client, inactive, and unlinked accounts separately.
-- 4. Unlinked/inactive accounts intentionally resolve to no app identity.
-- 5. Do not expose the service-role key to browser code.
