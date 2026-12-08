# Milestone A — deploy & access

Apply migrations on your Supabase project (Dashboard → SQL Editor), **in this order**:

1. **If you see `relation ecmr_audit_logs does not exist`:** run  
   `supabase/migrations/20261208154500_prerequisite_missing_ecmr_tables.sql`
2. Then run  
   `supabase/migrations/20261208150000_milestone_a_tenant_auth_rls_numbering.sql`

## First login

1. Open the app → **Create account** (email + password).
2. Complete **Create company workspace** (or link an existing user to the demo tenant — see below).
3. Enable **Email** provider under Supabase → Authentication → Providers.

## Use existing demo tenant data

After you sign up, link your user to the seeded company (Supabase SQL editor):

```sql
INSERT INTO tenant_memberships (tenant_id, user_id, role)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  '<your-auth-user-uuid>',
  'owner'
);
```

Find your user id in **Authentication → Users**.

## Breaking change

Anonymous access to `ecmrs` and related tables is removed. Drivers and dispatchers must sign in. Public whistleblower `#report` links still work without login.

## Official CMR numbers

Dispatchers/owners: open an e-CMR → **Issue official CMR number** (`YYYY-00001` per tenant per UTC year, gap-free sequence).