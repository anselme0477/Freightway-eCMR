# Milestone I Phase 3 — verification codes & QR

## Supabase

Run **one paste, whole file, in order**:

`supabase/manual/milestone_i_phase3_supabase_paste.sql`

(or the same content in `supabase/migrations/20261211120000_milestone_i_phase3_verification_codes.sql`)

Do **not** run digest-only snippets alone. If a run failed partway, run the full paste again (idempotent `IF NOT EXISTS` / `CREATE OR REPLACE`).

- `platform_secrets.verification_code_pepper` (auto-generated on first apply)
- `ecmrs.verification_code` (tenant-visible via normal RLS)
- `public_lookup_by_code(p_code)` for anon/authenticated
- Seal RPC now allocates a code and returns `verification_code`

**Ops:** To rotate pepper in production, update `platform_secrets` only with a coordinated re-hash plan (existing codes would break). New deploys should backup pepper.

## Smoke

1. Seal e-CMR → drawer shows formatted code.
2. Download PDF → footer QR + code; scan opens `#v?c=…` → track (or expired).
3. `#track` form accepts pasted code (26 Crockford chars).
4. Dispatcher QR scan: verification QR opens public track if not in local list.

Phase 4: rate limits on public RPCs.