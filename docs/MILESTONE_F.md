# Milestone F — BYO storage & GDPR staging TTL

Run in Supabase SQL Editor:

`supabase/migrations/20261208210000_milestone_f_byo_storage_gdpr_staging.sql`

## App (`#settings`, owners only)

| Archive mode | Behaviour |
|--------------|-----------|
| **legacy_public** (default) | Driver photos → public `ecmr-photos` bucket (unchanged) |
| **gdpr_staging** | Private `ecmr-staging/{tenantId}/…`, registry TTL (default **48h**) |
| **manual** | Same staging; archive PDF locally from dispatcher drawer |
| **webhook** | On **Download PDF**, POST JSON + signed photo URL to your HTTPS endpoint (`X-Freightway-Signature` HMAC when secret set) |

Professional or Enterprise plan required for non-legacy modes (enforced in RPC).

Metadata + `export_hash` stay in PostgreSQL (7–10 year retention column on settings).

## Purge job

Schedule daily (SQL Editor, pg_cron, or Edge cron):

```sql
SELECT public.purge_expired_staging_files();
```

Deletes expired rows from `ecmr_staging_files` and matching `storage.objects`.

## Smoke test

1. Run migration.
2. Owner → gear icon → **Archive & GDPR** → set **GDPR staging** → save.
3. Driver upload → dispatcher drawer shows photo (signed URL).
4. **Download PDF** → staging marked delivered (1h grace) then purgeable.
5. Webhook mode → point to RequestBin → download PDF → inspect POST body.

## Not in this slice (roadmap)

- Google Drive `drive.file` upload
- SFTP / server-side retry queue
- Edge Function webhook relay (browser POST may hit CORS on some endpoints)