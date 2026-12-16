# Phase 5 — Worker assignment and delivery progress

## Included in this slice
- Admin assignment workspace at `/admin/assignments`: lists active projects and active workers, assigns a worker to a project, and records the worker in `project_members`.
- Worker workboard at `/worker/workboard`: lists only tasks assigned to the signed-in worker and supports task status updates.
- Migration 05 adds a narrow SECURITY DEFINER RPC. It verifies the authenticated account has the WORKER role and an active worker record, verifies task assignment, and changes only status/completion/update timestamps.
- No browser-side service-role key and no client-side assignment controls.

## Rollout
1. Apply migration 01.
2. Review and apply migration 03 in staging, auditing all pre-existing policies first.
3. Apply migration 04 for client request intake.
4. Apply migration 05 for the worker progress RPC.
5. Ensure each worker has a `public.workers.user_id` matching the Supabase Auth/profile UUID and status ACTIVE.
6. Ensure tasks have `assigned_worker_id` set to the worker record ID. The admin assignment screen assigns the project; task assignment is still a separate admin action.
7. Verify admin can assign projects, worker sees only assigned tasks, another worker cannot update the task, and worker cannot change task title, assignment, deadline, or project.

## Important boundary
Project assignment does not automatically create or assign tasks. Existing admin task management remains the source for task creation and task-level assignment. Client delivery approval, revision handling, and secure file uploads are subsequent workflow slices.

## Payment lock
No payment gateway, invoice payment, wallet, payout, transfer, or money movement is added or enabled by this phase.
