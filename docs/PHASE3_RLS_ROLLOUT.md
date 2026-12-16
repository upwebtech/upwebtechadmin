# Phase 3 — Row Level Security rollout

## What this migration does

Apply `migrations/03_row_level_security.sql` only after the initial schema exists. It enables PostgreSQL Row Level Security on all 17 business tables in `migrations/01_initial_schema.sql` and scopes access to the authenticated Supabase user.

- Admins (`SUPER_ADMIN`, `ADMIN`) can manage business records.
- Clients can read only their own profile, client record, projects, project-related content, invoices and payment history. Clients can submit project requirements and revision requests for their own projects.
- Workers can read only their own worker profile and projects/tasks where they are assigned or are project members. Workers can update tasks assigned to them.
- Authenticated users can read the services catalogue.
- Notifications are private to their recipient.
- Activity logs and expenses are admin-only.
- Files are limited by project membership and CLIENT_VISIBLE / WORKER_VISIBLE visibility.
- Payments are read-only for clients. No client payment creation, wallet, payout, transfer, or payment gateway action is introduced.

## Important pre-deployment checks

1. Back up the Supabase database.
2. Confirm that `public.users.id` exactly matches each Supabase Auth user's UUID. The application resolves the role using this UUID.
3. Confirm every client and worker account has the correct `clients.user_id` or `workers.user_id` mapping.
4. Review existing policies in Supabase. PostgreSQL permissive policies are OR-combined; an older broad policy can defeat the intended restrictions. Remove or replace obsolete permissive policies after reviewing them.
5. Review storage bucket policies separately. These table policies do not secure Supabase Storage objects.
6. Run the migration in a staging project first. Do not run seed/demo users as real Auth accounts.

## Apply

Open Supabase Dashboard → SQL Editor, paste the contents of `migrations/03_row_level_security.sql`, and run it after the schema migration. Do not expose a service-role key in the browser or commit it to the repository.

## Verification checklist

Use separate real Auth accounts for a SUPER_ADMIN, ADMIN, WORKER, and two different CLIENT users.

- [ ] Signed-out / anon requests cannot read business tables.
- [ ] Client A cannot select Client B's profile, client record, projects, files, invoices, or payment history.
- [ ] Client A cannot create requirements or revisions against Client B's project.
- [ ] Client cannot insert/update/delete invoices or payments.
- [ ] Worker A cannot read Worker B's private profile or unrelated projects/tasks.
- [ ] Worker A can read assigned/member projects and update only tasks assigned to that worker.
- [ ] Worker cannot change project ownership, assignment, invoice, payment, expense, user role, or account status.
- [ ] Admin can manage business records.
- [ ] Notifications are visible only to their owner and admins.
- [ ] INTERNAL and PUBLIC files are not exposed by these participant policies; Storage bucket rules are separately tested.
- [ ] No wallet, payout, transfer, or payment-initiation UI/API is enabled.

## Known boundaries

RLS is the database enforcement layer; the Next.js route guards are only a navigation/UI layer. Test policies with the Supabase client under each actual role. This migration assumes the initial schema's table and column names and does not change schema shape. It does not configure Storage policies, Auth account provisioning, production environment variables, or external payment integrations.

The legacy seed migration contains demo data and must not be treated as a production account provisioning process. In particular, create Auth users first and link profile rows by the exact Auth UUID.
