# Milestone I — ops (post Phase 4)

Optional follow-ups after phases 1–4 are live in app + Supabase.

## 1. Daily staging purge (recommended)

**Why:** `gdpr_staging` TTL only deletes storage when `purge_expired_staging_files()` runs.

**Steps**

1. Ensure Phase 4 SQL is applied (`milestone_i_phase4_supabase_paste.sql`) so purge writes `platform_ops_runs`.
2. Enable **pg_cron** in Supabase Dashboard → Database → Extensions.
3. Run entire file: `supabase/manual/milestone_i_ops_purge_cron_supabase_paste.sql`

Schedule: **02:05 UTC** daily. Super-admin shows **staging purge last run** after the first execution.

**Manual purge anytime**

```sql
SELECT public.purge_expired_staging_files();
```

## 2. PDF re-export (legacy verify fingerprints)

**Why:** Pre–Milestone I Phase 1, `export_hash` was a **JSON payload** digest, not the PDF byte hash printed in the footer. `#verify` upload compares PDF bytes → old PDFs fail until re-exported.

**Per document (dispatcher)**

1. Open eCMR in dashboard drawer.
2. **Download PDF** — updates `export_hash` from current PDF bytes.
3. If already **sealed**, confirm the re-export dialog so `seal_export_hash` matches the new PDF.

**Find candidates (approximate)**

Rows hashed before Phase 1 deploy date — adjust cutoff if needed:

```sql
SELECT reference_number, official_cmr_number, export_hash_at, sealed_at
FROM public.ecmrs
WHERE export_hash IS NOT NULL
  AND export_hash_at < timestamptz '2025-12-11'
ORDER BY export_hash_at NULLS LAST
LIMIT 200;
```

Re-download PDF for each reference you still need inspectors to verify.

## 3. Not in this runbook

| Item | When |
|------|------|
| TSA timestamp | Enterprise / legal non-repudiation roadmap |
| Stripe billing | When monetization is unpaused |
| Rotate `verification_code_pepper` | Only with a planned re-hash migration |