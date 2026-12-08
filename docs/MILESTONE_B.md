# Milestone B — legal CMR fields (run in Supabase SQL Editor)

After Milestone A is applied, run:

`supabase/migrations/20261208170000_milestone_b_cmr_legal_fields.sql`

This adds:

- `legal_data` JSON on `ecmrs` (boxes 1–24, ADR, europallets)
- Extended status values (`Planned`, `Loaded`, `Unloaded`, `Signed`, …)
- `cmr_party_addresses` address book per tenant
- `duplicate_ecmr()` RPC

Dispatcher dashboard: **New e-CMR**, **Edit legal fields**, **Duplicate draft**.