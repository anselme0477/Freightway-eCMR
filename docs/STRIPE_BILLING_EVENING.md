# Stripe billing — evening test (on hold until you wire secrets)

Code is on GitHub **before** Supabase migration / Edge deploy. Production stays unchanged until you complete these steps.

## 1. Supabase SQL (production project)

Run in SQL Editor:

`supabase/migrations/20261210180000_stripe_platform_billing.sql`

## 2. Deploy Edge Function

From a machine with [Supabase CLI](https://supabase.com/docs/guides/cli) linked to the project:

```bash
supabase functions deploy stripe-webhook --no-verify-jwt
```

Webhook URL (replace project ref):

`https://<PROJECT_REF>.supabase.co/functions/v1/stripe-webhook`

## 3. Edge Function secrets (Dashboard → Edge Functions → stripe-webhook → Secrets)

| Secret | Example |
|--------|---------|
| `STRIPE_SECRET_KEY` | `sk_test_...` |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` (from Stripe webhook endpoint) |
| `SUPABASE_URL` | `https://<ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | service role (never in Vite) |
| `FREIGHTWAY_SUPPLIER_NAME` | Legal name on UBL |
| `FREIGHTWAY_SUPPLIER_VAT` | BE VAT number |
| `PEPPOL_PROVIDER` | `none` (default until access point is ready) |

Optional later: `PEPPOL_SUBMIT_URL`, `PEPPOL_API_KEY` when you connect Storecove/Billit/etc.

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are often auto-injected; add them if the function logs “not configured”.

## 4. Stripe Dashboard (test mode)

1. **Products / Prices** for Start / Plus / Pro / Enterprise (EUR, recurring).
2. On each **Price**, set metadata:
   - `freightway_plan` = `start` | `plus` | `pro` | `enterprise`
   - `freightway_interval` = `monthly` | `annual`
3. **Payment Links** → paste URLs into Vercel `VITE_CHECKOUT_*` (see `.env.example`).
4. **Developers → Webhooks** → endpoint = Edge URL above. Events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.finalized`
   - `invoice.paid`
5. Enable **Tax** and **SEPA** in Billing settings when ready.

## 5. Vercel (optional for first webhook test)

Keep `VITE_BILLING_CHECKOUT_ENABLED=false` until Payment Links work.

The app already appends `client_reference_id=<tenant-uuid>` and `prefilled_email` when opening checkout — required to map payment → tenant.

## 6. Smoke test

1. Owner: **Settings → Billing** → fill legal name + VAT (+ Peppol if you have an endpoint).
2. Pay with Stripe test card or SEPA test method (Payment Link or Checkout).
3. Check:
   - `#super-admin` → Recent payments (Stripe events)
   - **Settings → Billing** → “FreightWay subscription invoices” + **Download UBL**
   - Tenant `plan` / `billing_status` updated (or set manually if webhook partial)
4. Super admin → **Export accounting (CSV)**.

## 7. Go live (later)

- Flip `VITE_BILLING_CHECKOUT_ENABLED=true` + all `VITE_CHECKOUT_*` on Production → redeploy.
- Switch Stripe to live keys + live webhook secret.
- Confirm BE VAT / Peppol with your comptable.