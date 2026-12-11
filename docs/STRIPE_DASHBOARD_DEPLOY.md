# Stripe webhook — Supabase Dashboard deploy (Option B)

No local folder / CLI required.

## 1. Copy the function code

Open in GitHub:

`supabase/manual/stripe-webhook-dashboard-paste.ts`

Click **Raw**, then **Ctrl+A** → **Ctrl+C** (entire file).

## 2. Create the function

1. Supabase Dashboard → **Edge Functions**.
2. **Deploy a new function** / **Create function**.
3. **Name:** `stripe-webhook` (exact spelling).
4. Replace the template with the pasted code.
5. **Important:** Turn **off** “Verify JWT” / “Enforce JWT” (Stripe calls without Supabase login).
6. **Deploy**.

## 3. Webhook URL

From **Connect** or the function details:

`https://<YOUR_REF>.supabase.co/functions/v1/stripe-webhook`

Use this in Stripe (Step 3 of billing setup).

## 4. Secrets (function → Secrets)

| Secret | Value |
|--------|--------|
| `STRIPE_SECRET_KEY` | `sk_test_...` |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` (after Stripe webhook created) |
| `SUPABASE_URL` | `https://<YOUR_REF>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role from Connect |
| `FREIGHTWAY_SUPPLIER_NAME` | Legal name |
| `FREIGHTWAY_SUPPLIER_VAT` | BE VAT |
| `PEPPOL_PROVIDER` | `none` |

## 5. Quick check

Browser GET on the webhook URL → **405** is OK. **503** → add missing secrets.

See also `docs/STRIPE_BILLING_EVENING.md` for Stripe products and test payment.