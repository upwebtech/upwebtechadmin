-- UP Web Tech — Phase 6: database-backed tasks and client review actions.
-- Apply after migrations 01, 03, 04 and 05. Test in staging first.
begin;

-- Task creation remains admin-only through the existing tasks_admin_manage policy.
-- This RPC allows a client to approve only a task currently submitted for review
-- within a project owned by their own client profile.
create or replace function public.client_approve_review_task(p_task_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project_id uuid;
begin
  if (select public.current_app_role()) is distinct from 'CLIENT'::public.user_role then
    raise exception 'Only clients can approve submitted work';
  end if;

  select t.project_id into v_project_id
  from public.tasks t
  join public.projects p on p.id = t.project_id
  join public.clients c on c.id = p.client_id
  where t.id = p_task_id
    and t.status = 'IN_REVIEW'::public.task_status
    and c.user_id = (select auth.uid())
    and c.status = 'ACTIVE'::public.user_status
  for update of t;

  if v_project_id is null then
    raise exception 'Review task not found for your account';
  end if;

  update public.tasks
  set status = 'DONE'::public.task_status,
      completed_at = now(),
      updated_at = now()
  where id = p_task_id;

  if not exists (
    select 1 from public.tasks
    where project_id = v_project_id
      and status <> 'DONE'::public.task_status
  ) then
    update public.projects
    set status = 'APPROVED'::public.project_status,
        updated_at = now()
    where id = v_project_id
      and status not in ('CANCELLED'::public.project_status, 'COMPLETED'::public.project_status);
  end if;
end;
$$;

-- Create a revision request and mark the selected review task as requiring changes.
-- The client can only target a task in their own project that is in review.
create or replace function public.client_request_task_revision(
  p_task_id uuid,
  p_description text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project_id uuid;
  v_revision_id uuid;
begin
  if (select public.current_app_role()) <> 'CLIENT'::public.user_role then
    raise exception 'Only clients can request revisions';
  end if;
  if p_description is null or length(trim(p_description)) < 5 or length(p_description) > 5000 then
    raise exception 'Please provide revision details (5–5000 characters)';
  end if;

  select t.project_id into v_project_id
  from public.tasks t
  join public.projects p on p.id = t.project_id
  join public.clients c on c.id = p.client_id
  where t.id = p_task_id
    and t.status = 'IN_REVIEW'::public.task_status
    and c.user_id = (select auth.uid())
    and c.status = 'ACTIVE'::public.user_status
  for update of t;

  if v_project_id is null then
    raise exception 'Review task not found for your account';
  end if;

  insert into public.revisions(project_id, requested_by, description, status)
  values (v_project_id, (select auth.uid()), trim(p_description), 'OPEN'::public.revision_status)
  returning id into v_revision_id;

  update public.tasks
  set status = 'CHANGES_REQUIRED'::public.task_status,
      completed_at = null,
      updated_at = now()
  where id = p_task_id;

  return v_revision_id;
end;
$$;

revoke all on function public.client_approve_review_task(uuid) from public;
revoke all on function public.client_request_task_revision(uuid, text) from public;
grant execute on function public.client_approve_review_task(uuid) to authenticated;
grant execute on function public.client_request_task_revision(uuid, text) to authenticated;

commit;
