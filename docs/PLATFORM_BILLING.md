# Platform billing (4-tier) & super admin

## Plans

| Plan | Monthly (excl. VAT) | Highlights |
|------|---------------------|------------|
| `trial` | €0 (30 days) | 2 tractors, 30 e-CMRs total |
| `start` | €25 | Web only, 1 tractor, 300 e-CMRs/year |
| `plus` | €50 | + driver app, 3 tractors, 1,000/year |
| `pro` | €100 | Archive/webhook/calendar, UBL, 2,500/year |
| `enterprise` | €150 | Peppol, PDF import, branding, fair-use CMRs |

Legacy DB values `starter` / `professional` map to `start` / `plus` via `normalizePlan()` and SQL migration.

Annual **15% discount** is reflected in checkout link pricing when you create annual Payment Links. Overage: **€15 / 100 e-CMRs** (tracked via `bonus_cmr_credits` + admin grants).

## Checkout (Payment Links)

Controlled by `VITE_BILLING_CHECKOUT_ENABLED` (default **off**). URLs live in `src/lib/planCheckout.ts` / `.env.example`.

Owners see **Upgrade** on Settings → Billing; when enabled, buttons open Stripe/Mollie Payment Links in a new tab. Plan in the database still updates via super admin until webhooks ship.

Full go-live steps: **`docs/DEPLOYMENT_BILLING_CHECKLIST.md`**.

## App wiring

- Constants: `src/lib/planConfig.ts`, gates: `src/lib/planFeatures.ts`
- Pricing UI: Settings → Billing (`PlanPricingCards`)
- CMR cap: `check_tenant_can_create_ecmr` RPC + `assertCanCreateEcmr()` before insert
- Owner `set_plan` RPC is disabled; use super admin or payment webhooks (future)

## Super admin

1. Run migration: `supabase/migrations/20261209000000_platform_plans_super_admin.sql` in Supabase SQL Editor.
2. Promote your user (replace email):

```sql
UPDATE public.profiles
SET is_super_admin = true
WHERE id = (SELECT id FROM auth.users WHERE email = 'you@example.com');
```

3. Sign in and open `#super-admin` (header link when `is_super_admin`).

RPCs: `super_admin_overview`, `super_admin_list_tenants`, `super_admin_update_tenant`, `super_admin_recent_payments`, `super_admin_integration_failures`.

## Payment events

Table `platform_payment_events` is populated by the `stripe-webhook` Edge Function (on hold until secrets + migration). Subscription UBL rows live in `platform_subscription_invoices`. Evening setup: **`docs/STRIPE_BILLING_EVENING.md`**.