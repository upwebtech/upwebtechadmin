# Phase 4 — Client project request intake

## Workflow delivered in this phase
1. A signed-in client opens `/client/request` and submits a service type, project title, brief, and optional preferred deadline.
2. The app resolves the client's `clients` row using the authenticated Supabase user UUID. It never accepts a client ID from the browser form.
3. A request is inserted into `projects` with status `LEAD`, no assigned worker, and zero budget/price.
4. An admin reviews incoming requests at `/admin/requests`.
5. Admin can approve a request into `PLANNING` or decline it into `CANCELLED`. Existing project/task pages remain intact.

## Database rollout
Apply `migrations/04_client_project_requests.sql` only after migrations 01 and 03 in a staging Supabase project. Migration 03 must be reviewed for legacy permissive policies first: PostgreSQL permissive policies combine with OR, so an older broad policy can defeat a restrictive new policy.

The client insert policy deliberately constrains ownership, status, assignment, financial values, and delivery URLs. Clients receive no project UPDATE permission. Admins remain the only role that can approve, decline, assign workers, or edit project metadata.

## Important integration requirements
- Each authenticated client needs exactly one active `public.clients` row with `user_id = auth.users.id`.
- The app uses the existing Supabase Auth session and public profile. Do not use the demo store for real requests.
- Existing worker task assignment and delivery flows are not replaced by this intake slice.
- RLS is effective only after the migration is applied to the correct Supabase project and existing policies/storage permissions are audited.
- Do not put a service-role key in the browser.

## Payment lock
This phase creates no payment intent, checkout, wallet, payout, transfer, or money movement. Budget and final price remain zero at client submission; any quotation/invoicing is a separate admin-controlled workflow.
