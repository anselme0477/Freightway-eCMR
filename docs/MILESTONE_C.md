# Milestone C — audit hash chain, IP, bilingual PDF v2

Run in Supabase SQL Editor **after** Milestones A and B:

`supabase/migrations/20261208190000_milestone_c_audit_hash_bilingual_pdf.sql`

## Database

- `ecmr_audit_logs`: `payload_hash`, `chain_hash`, `user_agent`, `device_id`, `client_ip`
- RPC `log_ecmr_audit_event(...)` — server-side SHA-256 payload + hash chain per reference
- RPC `set_ecmr_export_hash(...)` — stores last PDF export fingerprint on `ecmrs`
- Direct `INSERT` on `ecmr_audit_logs` is revoked for `authenticated` (use RPC only)

## App

- Driver GPS audit events call `log_ecmr_audit_event` (device id + user agent from browser)
- Dispatcher drawer: **GPS & integrity audit trail** with chain hash preview
- PDF v2: bilingual FR/EN CMR box labels, legal fields, SHA-256 footer; download records `export_hash`

## Smoke test

1. Driver: submit e-CMR with GPS → audit row appears in dashboard drawer with chain hash
2. Dispatcher: **Download PDF** → open PDF, check FR/EN labels and SHA-256 at bottom
3. Re-download same e-CMR → hash should match if data unchanged