-- UP Web Tech — Phase 4: controlled client project intake.
-- Apply only after migrations/01_initial_schema.sql and 03_row_level_security.sql.
-- Client submissions enter as LEAD with no worker assignment and zero financial values.
-- Admins alone approve/decline and move accepted work into PLANNING.
-- No payment, wallet, payout, or transfer operation is introduced.

begin;

create policy projects_client_submit_request
on public.projects
for insert
to authenticated
with check (
  status = 'LEAD'::public.project_status
  and assigned_worker_id is null
  and client_id in (
    select c.id
    from public.clients c
    where c.user_id = (select auth.uid())
      and c.status = 'ACTIVE'::public.user_status
  )
  and coalesce(estimated_budget, 0) = 0
  and coalesce(final_price, 0) = 0
  and website_url is null
  and staging_url is null
  and repository_url is null
  and completed_at is null
);

-- The policy above intentionally grants INSERT only. Existing project update
-- permissions remain admin-only through projects_admin_manage in migration 03.
-- Clients cannot self-approve, set a worker, or alter a request after submission.

commit;
