# Milestone B — legal CMR fields (run in Supabase SQL Editor)

After Milestone A is applied, run:

`supabase/migrations/20261208170000_milestone_b_cmr_legal_fields.sql`

If you see `invalid input value for enum ecmr_status`, your `ecmrs.status` column uses the `ecmr_status` enum (not text). Run `supabase/migrations/20261208165500_ecmr_status_enum_milestone_b.sql` first, then run the Milestone B script **without** the `ecmrs_status_check` block (see below in chat/docs).

This adds:

- `legal_data` JSON on `ecmrs` (boxes 1–24, ADR, europallets)
- Extended status values (`Planned`, `Loaded`, `Unloaded`, `Signed`, …)
- `cmr_party_addresses` address book per tenant
- `duplicate_ecmr()` RPC

Dispatcher dashboard: **New e-CMR**, **Edit legal fields**, **Duplicate draft**.