# Milestone I Phase 4 — hardening

## Supabase

Run entire file in SQL Editor:

`supabase/manual/milestone_i_phase4_supabase_paste.sql`

| Change | Detail |
|--------|--------|
| Rate limits | Per IP per minute: track 45, verify 30, code 20 → `error: rate_limited` |
| New tenants | `register_tenant_for_user` seeds `tenant_archive_settings` with `gdpr_staging` |
| Column default | `tenant_archive_settings.archive_mode` default → `gdpr_staging` (new rows only) |
| Purge telemetry | `purge_expired_staging_files()` writes `platform_ops_runs` |
| Super admin | `super_admin_overview` adds `ecmr_sealed`, `ecmr_sealed_pct`, staging purge last run |

Existing tenants without archive settings still fall back to `legacy_public` in `get_tenant_archive_settings()`.

## Ops

Daily job: enable **pg_cron**, then run `supabase/manual/milestone_i_ops_purge_cron_supabase_paste.sql`.  
See `docs/MILESTONE_I_OPS.md` (purge + PDF re-export).

After first run, `#super-admin` shows last purge time.

## Smoke

1. `#track` / `#verify` work under normal use; hammering > limit returns friendly message (after deploy).
2. New company signup → Settings → Archive shows GDPR staging.
3. Super-admin KPIs: sealed % and purge row (after one manual purge).