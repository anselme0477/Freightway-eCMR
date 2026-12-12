# Milestone I — ops (post Phase 4)

Optional follow-ups after phases 1–4 are live in app + Supabase.

## 1. Daily staging purge (recommended)

**Why:** `gdpr_staging` TTL only deletes storage when `purge_expired_staging_files()` runs.

**Steps**

1. Ensure Phase 4 SQL is applied (`milestone_i_phase4_supabase_paste.sql`) so purge writes `platform_ops_runs`.
2. Enable **pg_cron** in Supabase Dashboard → Database → Extensions (or Integrations → Cron).
3. Run entire file: `supabase/manual/milestone_i_ops_purge_cron_supabase_paste.sql`

Schedule: **02:05 UTC** daily. Super-admin shows **staging purge last run** after the first execution.

**Manual purge anytime**

```sql
SELECT public.purge_expired_staging_files();
```

## 2. PDF re-export (legacy verify fingerprints)

**Why:** Pre–Milestone I Phase 1, `export_hash` was a **JSON payload** digest, not the PDF byte hash printed in the footer. `#verify` upload compares PDF bytes → old PDFs fail until re-exported.

### Ops checklist (dispatcher)

1. **#super-admin** → section **PDF verify re-export queue** (after app deploy + SQL below). Note references / tenants.
2. **Dashboard** → open each reference in the drawer.
3. Amber banner **Verify may fail on old PDFs** means `export_hash_at` is before **11 Dec 2025 UTC** (heuristic).
4. **Download PDF** — updates `export_hash` from current PDF bytes.
5. If **sealed**, confirm the re-export dialog so `seal_export_hash` matches.
6. Re-test **#verify** with the new PDF file.

### Super-admin SQL (one-time)

Run in SQL Editor: `supabase/manual/super_admin_legacy_pdf_exports_supabase_paste.sql`

Enables RPC `super_admin_list_legacy_pdf_exports` for the queue table in the app.

### Ad-hoc SQL (same rule as the queue)

```sql
SELECT reference_number, official_cmr_number, export_hash_at, sealed_at
FROM public.ecmrs
WHERE export_hash IS NOT NULL
  AND export_hash_at < timestamptz '2025-12-11'
ORDER BY export_hash_at NULLS LAST
LIMIT 200;
```

## 3. Not in this runbook

| Item | When |
|------|------|
| TSA timestamp | Enterprise / legal non-repudiation roadmap |
| Stripe billing | When monetization is unpaused |
| Rotate `verification_code_pepper` | Only with a planned re-hash migration |