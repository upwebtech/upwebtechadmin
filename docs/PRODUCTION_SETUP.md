# UP Web Tech — Production Setup Runbook

This runbook prepares the existing application for a controlled production launch. It does not enable payment processing.

## 1. Deployment architecture

- Application: Next.js 16 on Vercel.
- Database, authentication and private object storage: Supabase.
- Source of truth: GitHub `main` branch.
- Payments: intentionally disabled; do not add live payment credentials or enable money movement during this phase.

## 2. Supabase project setup

1. Create or select the intended Supabase project.
2. In **Project Settings → API**, copy the project URL and publishable/anon key.
3. Add these variables to the Vercel project for Preview and Production environments:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
   ```

4. Add the same variables to a local `.env.local` only when running locally.
5. Never expose a Supabase service-role/secret key through a `NEXT_PUBLIC_*` variable or browser code.

## 3. Database migrations

Run the numbered SQL migrations in order, using the repository versions:

1. `migrations/01_initial_schema.sql`
2. `migrations/02_seed_data.sql` — demo data only; do not run against production.
3. `migrations/03_supabase_auth_rls.sql`
4. `migrations/04_service_requests.sql`
5. `migrations/05_super_admin_user_management.sql`
6. `migrations/06_service_request_project_conversion.sql`
7. `migrations/07_project_worker_assignment.sql`
8. `migrations/08_worker_task_review_workflow.sql`
9. `migrations/09_private_project_file_storage.sql`
10. `migrations/10_project_messaging.sql`
11. `migrations/11_project_message_notifications.sql`

After migrations 01 and 03–11 are applied, run `migrations/tests/security_regression.sql` in the Supabase SQL Editor. Resolve every failure before onboarding real users. Do not apply the demo seed migration to a production database.

## 4. Authentication and user onboarding

1. Configure Supabase Auth email/password sign-in.
2. Set the Supabase **Site URL** to the deployed application origin.
3. Add the production origin and the required local development origin to the Auth redirect URL allowlist.
4. Create the owner account through the intended secure onboarding process.
5. Verify that the initial owner is assigned the `SUPER_ADMIN` role only through the privileged database/admin procedure described by the migrations.
6. Create worker and client accounts individually and verify each account's profile/role mapping.
7. Test sign-in, sign-out, refresh, password recovery and unauthorized route access.

Do not use preview/demo persona selection as authentication. Do not share demo credentials with real users.

## 5. Vercel deployment

1. Import `upwebtech/upwebtechadmin` into the intended Vercel team/account.
2. Select the Next.js framework preset and the repository root directory.
3. Set the environment variables from section 2 in the correct Vercel environments.
4. Deploy a Preview build first.
5. Verify the Preview URL with the smoke tests below.
6. Promote/deploy to Production only after the checks pass.

The GitHub Actions CI workflow runs `npm ci`, ESLint, `npx tsc --noEmit`, and `npm run build` for pushes and pull requests targeting `main`.

## 6. Release smoke tests

- [ ] Landing page and responsive navigation render.
- [ ] Unauthenticated users cannot access protected Admin, Worker or Client routes.
- [ ] A client can only view their own requests, projects, messages, files and notifications.
- [ ] A worker can only view assigned work and permitted project resources.
- [ ] A non-admin cannot access user/role administration or financial administration.
- [ ] Admin can review and assign requests/projects.
- [ ] Worker task submission and Admin review work as intended.
- [ ] Client-safe project progress does not expose internal worker notes or admin-only feedback.
- [ ] Private file upload/download works only for authorized project participants.
- [ ] Messaging and notification visibility is limited to project participants.
- [ ] The read-only security regression SQL completes successfully.
- [ ] No payment gateway, payment API key, or live money-transfer action is enabled.

## 7. Operational safeguards still required

Before a public production launch, complete a server-side authorization review for every sensitive mutation, verify RLS policies against real user accounts, configure database backups and restore testing, establish audit logging and incident response, and review rate limits, abuse controls, privacy policy and terms.

The README currently identifies legacy preview screens still backed by an operational preview store. Treat those screens as non-production until their persistence and access control are migrated and tested.

## 8. Payment lock

Payment processing is out of scope for this release. Keep payment routes/actions unavailable, do not configure live gateway credentials, and do not accept or store card/UPI credentials. A future payment release requires a separate design and review covering provider-hosted checkout, signed webhook verification, idempotency, refunds, reconciliation, audit trails and explicit owner approval.
