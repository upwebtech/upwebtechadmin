# Phase 6 — Database tasks and client delivery review

- Replaces admin task demo-store screen with Supabase-backed task listing and creation.
- Admin chooses project, active worker, priority, deadline and task brief.
- Client project page reads only projects/tasks allowed by RLS.
- Client can approve only an IN_REVIEW task in their own project, or request a revision.
- Revision requests create a revisions row and move the task to CHANGES_REQUIRED.
- A project becomes APPROVED only after all its tasks are DONE.

## Migration order
01 initial schema → 03 RLS → 04 client requests → 05 worker controls → 06 client review RPCs. Apply in staging first; no live database has been changed.

## Security
Client RPCs are SECURITY DEFINER with empty search_path, authenticated grants, role checks, active client ownership checks and task-state checks. Review all legacy permissive policies because PostgreSQL permissive policies OR together. Test cross-client isolation and unauthorized RPC calls.

## Secure uploads
Storage upload is deliberately not enabled. The repo has no verified private bucket/object policies. Do not expose public object URLs; implement private bucket path ownership and signed URL retrieval in a later phase.

## Payments
Gateway, checkout, wallet, payouts, transfers and money movement remain LOCKED.
