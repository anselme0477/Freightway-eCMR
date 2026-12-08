# Milestone E — public track & verify

Run in Supabase SQL Editor:

`supabase/migrations/20261208200000_milestone_e_public_track_verify.sql`

## Public URLs (no login)

| Hash | Purpose |
|------|---------|
| `#track` or `#track?ref=YOUR-REF` | Status, signatures flags, delivery place (limited fields) |
| `#verify` or `#verify?ref=…&hash=SHA256` | Match PDF export fingerprint (`export_hash` from Milestone C) |

RPCs `public_track_ecmr` and `public_verify_ecmr` are granted to **anon** — no direct `ecmrs` SELECT for anonymous users.

## In the app

- Dispatcher drawer: **Copy public track link**
- QR codes encode the public `#track?ref=…` URL (dashboard scanner still resolves refs)

## Smoke test

1. Run SQL migration.
2. Open `https://YOUR-APP/#track?ref=AN-EXISTING-REFERENCE` in a private window (logged out).
3. Download PDF → copy SHA-256 footer → `#verify?ref=…&hash=…` → **valid** after export.