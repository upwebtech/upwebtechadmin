-- UP Web Tech — Phase 5: safe worker task progress updates.
-- Apply after migrations 01 and 03. Do not remove the admin task policies.
-- Worker RPC updates only status/completion timestamps; assignment and task
-- metadata cannot be changed through this function.

begin;

create or replace function public.worker_update_assigned_task_status(
  p_task_id uuid,
  p_new_status public.task_status
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_worker_id uuid;
begin
  if (select public.current_app_role()) <> 'WORKER'::public.user_role then
    raise exception 'Only active workers may update assigned task progress';
  end if;

  select w.id into v_worker_id
  from public.workers w
  where w.user_id = (select auth.uid())
    and w.status = 'ACTIVE'::public.user_status
  limit 1;

  if v_worker_id is null then
    raise exception 'Active worker profile not found';
  end if;

  if p_new_status not in (
    'TODO'::public.task_status,
    'IN_PROGRESS'::public.task_status,
    'BLOCKED'::public.task_status,
    'IN_REVIEW'::public.task_status,
    'CHANGES_REQUIRED'::public.task_status,
    'DONE'::public.task_status
  ) then
    raise exception 'Invalid task status';
  end if;

  update public.tasks t
  set status = p_new_status,
      completed_at = case when p_new_status = 'DONE'::public.task_status then now() else null end,
      updated_at = now()
  where t.id = p_task_id
    and t.assigned_worker_id = v_worker_id
    and exists (
      select 1 from public.projects p
      where p.id = t.project_id
        and p.status not in ('CANCELLED'::public.project_status, 'COMPLETED'::public.project_status)
    );

  if not found then
    raise exception 'Task not found or not assigned to your account';
  end if;
end;
$$;

revoke all on function public.worker_update_assigned_task_status(uuid, public.task_status) from public;
grant execute on function public.worker_update_assigned_task_status(uuid, public.task_status) to authenticated;

commit;
