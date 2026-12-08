# Pre-deployment billing checklist

Copy this into your notes. Complete **before** turning on paid subscriptions in production.

## Already in the app (no payment keys required)

- [x] 4-tier pricing UI in **Settings → Billing**
- [x] Owner-only **Upgrade / Change plan** buttons
- [x] Paywall URLs read from `VITE_*` env vars
- [x] Default: `VITE_BILLING_CHECKOUT_ENABLED=false` (no external checkout)

## 1. Supabase (production)

- [ ] Migration `20261209000000_platform_plans_super_admin.sql` applied
- [ ] Your platform owner user has `profiles.is_super_admin = true`
- [ ] Smoke test `#super-admin` on production URL

## 2. Vercel env — keep checkout OFF until links exist

- [ ] `VITE_BILLING_CHECKOUT_ENABLED` = **`false`** (or unset) while testing
- [ ] `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set for Production

## 3. Stripe and/or Mollie (when ready)

Create products (EUR, excl. VAT) matching `src/lib/planConfig.ts`:

| Plan | Monthly | Annual (−15% effective /mo) |
|------|---------|-----------------------------|
| Start | €25 | ~€21.25/mo billed annually |
| Plus | €50 | ~€42.50/mo |
| Pro | €100 | ~€85/mo |
| Enterprise | €150 | ~€127.50/mo |

- [ ] Create **Payment Links** (Stripe) or payment links (Mollie) for each plan × monthly/annual
- [ ] Optional: one link for **€15 / 100 e-CMR** overage → `VITE_CHECKOUT_OVERAGE_BUNDLE`
- [ ] Copy each URL into the matching `VITE_CHECKOUT_*` variable (see `.env.example`)

## 4. Turn on checkout (go-live moment)

In **Vercel → Project → Settings → Environment Variables** (Production):

- [ ] Paste all `VITE_CHECKOUT_*` URLs
- [ ] Set `VITE_BILLING_CHECKOUT_ENABLED` = **`true`**
- [ ] Set `VITE_BILLING_SUPPORT_EMAIL` (and optional `VITE_SALES_CONTACT_URL`)
- [ ] **Redeploy** production (env vars are baked into the Vite build)

## 5. Verify in the live app

- [ ] Sign in as **owner** → **Settings → Billing**
- [ ] Amber banner should **disappear** when checkout enabled
- [ ] Click **Upgrade** on Plus → new tab opens correct Payment Link
- [ ] Complete a **test payment** (Stripe test mode or small Mollie amount)
- [ ] Until webhooks exist: set tenant plan manually in **#super-admin**

## 6. After go-live (recommended next sprint)

- [ ] Stripe/Mollie **webhook** → update `tenants.plan`, `billing_status`, `billing_interval`
- [ ] Insert rows into `platform_payment_events` (super admin payments log)
- [ ] Customer portal link for invoices / cancel
- [ ] Schedule daily `purge_expired_staging_files()` if not already

## 7. Security reminders

- [ ] Never commit `.env.local` or payment secrets
- [ ] Webhook signing secrets only in Supabase Edge / Vercel server env (not `VITE_*`)
- [ ] Do not re-enable free owner `set_plan` in the app — payment or super admin only