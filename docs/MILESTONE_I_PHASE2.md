# Milestone I Phase 2 — seal & 48h roadside (ops)

## Supabase

Run in SQL Editor (or `supabase db push`):

`supabase/migrations/20261211000000_milestone_i_phase2_seal_roadside.sql`

Adds `sealed_at`, `roadside_visible_until`, `seal_export_hash`, RPC `seal_ecmr_for_roadside`, updates `public_track_ecmr`, audit event `sealed`.

## Smoke

1. Dispatcher drawer → **Seal for verification** (or download PDF when CMR is ready) → chip shows “Roadside until …”.
2. `#track?ref=…` within 48h → rich status + roadside banner.
3. After `roadside_visible_until` (test: `UPDATE ecmrs SET roadside_visible_until = now() - interval '1 minute' WHERE …`) → `#track` shows sealed-expired + link to `#verify`.
4. Dashboard drawer still shows full e-CMR.

## Cron (optional)

Schedule `purge_expired_staging_files()` daily — unchanged from Milestone F; not required for seal logic.