# Security and production readiness

## Current application status

The current UI still contains a **demo role switcher** backed by browser session state and seeded in-memory data. It is not authentication and must not be used to protect real customer, worker, project, invoice, payment, or expense information. The browser must never be trusted to decide a user's role.

Before production:
1. Configure Supabase Auth and create an Auth user for every application user.
2. Keep a matching `public.users` row with the same normalized email and an `ACTIVE` status. Set its role through a trusted server/admin process only.
3. Replace the demo `loginAs` flow with Supabase Auth sign-in/sign-out and load the profile from the authenticated session.
4. Enforce authorization in server components, route handlers, and server actions. Do not rely on hidden links or client-side role checks.
5. Apply `migrations/03_rls_policies.sql` to the intended Supabase project and test each role with separate accounts.
6. Never expose the Supabase service-role key in `NEXT_PUBLIC_*` variables or browser code.
7. Remove sample seed records and replace them only with verified production data after access tests pass.

## Migration 03

The migration enables RLS on every table created by `migrations/01_initial_schema.sql`. Policies are deny-by-default unless a role-specific rule grants access. Application identity is mapped by the verified Supabase JWT email to an active `public.users` record.

Important: this migration has not been executed against the user's Supabase project. Test it on a disposable Supabase project first. In particular, verify role mapping, client/worker associations, project membership, storage bucket policies (not included), and any additional tables added outside migration 01.

## Verification checklist

- [ ] Supabase Auth sign-in and sign-out work.
- [ ] No anonymous request can read or mutate private business tables.
- [ ] Client A cannot read Client B's projects, requirements, revisions, files, invoices, or payments.
- [ ] Worker A cannot read Worker B's tasks or internal files.
- [ ] Workers cannot modify invoice, payment, expense, user-role, or client ownership data.
- [ ] Only admins can access expenses and activity logs.
- [ ] Storage buckets have separate RLS policies.
- [ ] Production secrets are stored only in server-side environment variables.
- [ ] CI lint and production build both pass.


## Stable Auth identity upgrade (Migration 04)

Migration 04 adds a nullable, unique `public.users.auth_user_id` reference to `auth.users.id` and changes the application identity/role helpers to use the verified JWT subject (`auth.uid()`) instead of email matching. This avoids treating a mutable email address as the permanent account identifier.

Migration 04 is a follow-up to migration 03; it does not implement the sign-in UI, provision Auth accounts, or link existing users automatically. A trusted server-side/admin provisioning process must set `auth_user_id` and preserve the existing role. Unlinked and inactive profiles intentionally have no application identity. Never expose the Supabase service-role key or allow browser clients to write `auth_user_id` or `role`.

Test migrations 01, 03, and 04 in order on a disposable Supabase project before production. Verify admin, worker, client, inactive, and unlinked accounts, plus client-to-client and worker-to-worker isolation. Do not apply to the live database until those tests pass.
