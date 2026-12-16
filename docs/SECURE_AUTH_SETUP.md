# UP Web Tech — Secure Authentication Setup

## What this phase changes
- Replaces the browser-stored demo role with Supabase Auth sessions.
- Loads the user's role and active status from the existing `public.users` profile row.
- Adds an email/password sign-in page at `/login`.
- Protects Admin, Worker, and Client workspaces by role.
- Keeps the legacy `loginAs` API temporarily for old links, but it no longer grants or changes access.
- Does not enable payment collection, payouts, or money transfers.

## Required Supabase configuration
Set these environment variables in the deployment environment and local `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

Never put a Supabase service-role key in a `NEXT_PUBLIC_*` variable or in browser code.

## Provisioning accounts
1. Create each person in Supabase Authentication (email/password).
2. Copy the Auth user's UUID.
3. Insert a matching row into `public.users` with the exact same UUID as `id`.
4. Set `role` to `SUPER_ADMIN`, `ADMIN`, `WORKER`, or `CLIENT` as appropriate, and `status` to `ACTIVE`.
5. Only the platform owner should be able to create or promote admin accounts.

Example profile insert (replace all sample values):

```sql
insert into public.users (id, email, full_name, role, status)
values ('AUTH_USER_UUID', 'person@example.com', 'Person Name', 'CLIENT', 'ACTIVE');
```

## Important production requirement
The UI role guard is a navigation/access-control layer, not a substitute for database security. Before production, enable Supabase Row Level Security on every business table and add policies that scope rows by the authenticated user's profile and linked client/worker record. Do not expose service-role credentials to the browser. Test cross-client and cross-worker access with separate accounts.

## Payment lock
No payment gateway, payout, transfer, or wallet action is enabled by this phase. Keep payment operations disabled until a separate reviewed phase.
