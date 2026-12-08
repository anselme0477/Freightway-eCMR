# Milestone G — freight billing, UBL 2.1, Peppol-ready settings

Run in Supabase SQL Editor:

`supabase/migrations/20261208220000_milestone_g_billing_ubl_peppol.sql`

## Database

- `ecmr_billing` — freight price + VAT (RLS: **owner/dispatcher only**, drivers have no access)
- `tenant_billing_settings` — company VAT, bookkeeping email, Peppol endpoint
- RPCs: freight get/set, billing settings, annual CMR usage vs plan limit

## App

| Place | Feature |
|-------|---------|
| `#settings` → **Billing & Peppol** | Company + Peppol fields, usage meter |
| Dispatcher drawer | Hidden freight rate + **Download UBL** (Pro/Enterprise) |

UBL uses Peppol Billing 3.0 customization ID; optional embedded PDF (Base64).

## Limits (display only until Stripe/Mollie)

| Plan | CMRs / year |
|------|-------------|
| Starter | 300 |
| Professional | 1,000 |
| Enterprise | 2,500 |

## Smoke test

1. Run SQL migration.
2. Owner: `#settings` → Billing → fill VAT + Peppol endpoint → Save.
3. Dashboard drawer → enter freight € + VAT → Save → **Download UBL 2.1 XML + embedded PDF**.
4. Driver account: confirm no freight fields in UI (and no `ecmr_billing` RLS access).

## Not in this slice

- Live Peppol dispatch (Storecove/Billit)
- Stripe/Mollie checkout webhooks
- Auto-email to bookkeeping inbox on completion