/*
  Run in Supabase SQL Editor (postgres role).
  Replace OWNER_EMAIL and DRIVER_EMAIL before running the diagnostic block.
*/

-- 1) Do team RPCs exist?
SELECT proname,
       EXISTS (
         SELECT 1 FROM pg_proc p
         JOIN pg_namespace n ON n.oid = p.pronamespace
         WHERE n.nspname = 'public' AND p.proname = proname
       ) AS exists
FROM (VALUES
  ('list_tenant_members'),
  ('list_driver_invites'),
  ('list_tenant_drivers'),
  ('assign_ecmr_to_driver'),
  ('get_my_dispatch_tenant_id')
) AS t(proname);

-- 2) Memberships (must share same tenant_id for assign to work)
-- OWNER_EMAIL / DRIVER_EMAIL:
/*
SELECT u.email, m.tenant_id, ten.name, m.role, m.status, m.revoked_at, m.created_at
FROM auth.users u
JOIN public.tenant_memberships m ON m.user_id = u.id
JOIN public.tenants ten ON ten.id = m.tenant_id
WHERE lower(u.email::text) IN (lower('OWNER_EMAIL'), lower('DRIVER_EMAIL'))
ORDER BY u.email, m.created_at;
*/

-- 3) Latest e-CMRs — tenant_id must match owner company (not demo 000…001 unless that is your company)
/*
SELECT e.id, e.reference_number, e.tenant_id, ten.name, e.created_at
FROM public.ecmrs e
JOIN public.tenants ten ON ten.id = e.tenant_id
ORDER BY e.created_at DESC
LIMIT 15;
*/

-- 4) Stuck assignments (rare; driver shows 0/5 but DB has rows)
/*
SELECT u.email, count(*) AS active_assignments
FROM public.ecmr_driver_assignments a
JOIN auth.users u ON u.id = a.driver_user_id
WHERE a.duty_completed_at IS NULL
GROUP BY u.email;
*/

-- 5) Fix misfiled rows on DEMO tenant (only if your company is NOT Demo Logistics)
/*
UPDATE public.ecmrs e
SET tenant_id = 'YOUR_REAL_TENANT_UUID'
FROM public.tenants ten
WHERE e.tenant_id = '00000000-0000-0000-0000-000000000001'
  AND e.reference_number = 'YOUR_REF_HERE';
*/

-- 6) Apply dispatch tenant fix (same as migration 20261210150000_dispatch_tenant_context.sql)
-- Run that migration file if get_my_dispatch_tenant_id is missing.