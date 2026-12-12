# Terms of use — your draft vs product (for counsel)

Your proposed Terms describe a **zero-storage** model (only SHA-256 on our servers; all documents only on the customer’s infrastructure) and **eIDAS-qualified** electronic signatures.

**FreightWay e-CMR as shipped in this repo** works differently. Terms shown in `#terms` are adapted from your structure but aligned with actual behaviour:

| Topic | Your draft | Product today |
|--------|------------|----------------|
| **CMR data** | Not retained centrally; client-only storage | Tenant-scoped **PostgreSQL** (Supabase): consignment fields, signatures, audit, `export_hash`, seal metadata |
| **Documents / photos** | Transmitted only to customer infra | **Supabase Storage** (e.g. `ecmr-photos`, `ecmr-staging` with TTL) or **webhook** to your URL — see Settings → Archive |
| **PDF integrity** | SHA-256 ledger only | **SHA-256 of PDF bytes** stored on `ecmrs.export_hash`; public `#verify` compares uploaded PDF; seal + verification codes |
| **Signatures** | eIDAS “reliable” e-signatures | **In-app capture** (stroke bitmaps) + audit log — **not** a qualified trust service unless you add one |
| **Roadside** | Local file hashed at inspection | **#track** / 26-char code + limited fields for sealed window; full PDF held by you |
| **EEA** | Stated EEA hosting | Depends on **your Supabase project region**; configure EU region in production |

**2025-12 storage policy (shipped):** driver photos → private staging by default (48h purge); `legacy_public` removed from UI; webhook/TTL remain Pro+. Run `supabase/manual/archive_gdpr_staging_default_supabase_paste.sql` on production Supabase before relying on new uploads.

Before publishing, replace placeholders in `legal.terms.provider` (entity name, KBO/BCE, judicial district) in `src/i18n/locales/en.ts` and have Belgian counsel review.