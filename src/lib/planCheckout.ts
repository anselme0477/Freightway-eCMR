import { type BillingInterval, type Plan, planRank } from './planConfig';

const CHECKOUT_PLANS: Plan[] = ['start', 'plus', 'pro', 'enterprise'];

type CheckoutEnvKey =
  | 'VITE_CHECKOUT_START_MONTHLY'
  | 'VITE_CHECKOUT_START_ANNUAL'
  | 'VITE_CHECKOUT_PLUS_MONTHLY'
  | 'VITE_CHECKOUT_PLUS_ANNUAL'
  | 'VITE_CHECKOUT_PRO_MONTHLY'
  | 'VITE_CHECKOUT_PRO_ANNUAL'
  | 'VITE_CHECKOUT_ENTERPRISE_MONTHLY'
  | 'VITE_CHECKOUT_ENTERPRISE_ANNUAL'
  | 'VITE_CHECKOUT_OVERAGE_BUNDLE'
  | 'VITE_SALES_CONTACT_URL'
  | 'VITE_BILLING_SUPPORT_EMAIL';

function env(key: CheckoutEnvKey): string {
  const raw = import.meta.env[key];
  return typeof raw === 'string' ? raw.trim() : '';
}

/** Set to `true` on Vercel when Payment Links are ready. Default off. */
export function isBillingCheckoutEnabled(): boolean {
  return import.meta.env.VITE_BILLING_CHECKOUT_ENABLED === 'true';
}

export function billingSupportEmail(): string {
  return env('VITE_BILLING_SUPPORT_EMAIL') || 'admin@freightway.eu';
}

export function salesContactUrl(): string | null {
  const url = env('VITE_SALES_CONTACT_URL');
  if (url) return url;
  return `mailto:${billingSupportEmail()}?subject=${encodeURIComponent('FreightWay Enterprise')}`;
}

export function overageBundleCheckoutUrl(): string | null {
  if (!isBillingCheckoutEnabled()) return null;
  const url = env('VITE_CHECKOUT_OVERAGE_BUNDLE');
  return url || null;
}

function checkoutEnvKey(plan: Plan, interval: BillingInterval): CheckoutEnvKey {
  const tier = plan.toUpperCase() as Uppercase<typeof CHECKOUT_PLANS[number]>;
  const bill = interval === 'annual' ? 'ANNUAL' : 'MONTHLY';
  return `VITE_CHECKOUT_${tier}_${bill}` as CheckoutEnvKey;
}

export type CheckoutContext = {
  tenantId: string;
  customerEmail?: string | null;
};

function appendCheckoutParams(url: string, ctx?: CheckoutContext): string {
  try {
    const parsed = new URL(url);
    if (ctx?.tenantId) parsed.searchParams.set('client_reference_id', ctx.tenantId);
    if (ctx?.customerEmail) parsed.searchParams.set('prefilled_email', ctx.customerEmail);
    return parsed.toString();
  } catch {
    return url;
  }
}

export function planCheckoutUrl(plan: Plan, interval: BillingInterval, ctx?: CheckoutContext): string | null {
  if (!CHECKOUT_PLANS.includes(plan)) return null;
  const url = env(checkoutEnvKey(plan, interval));
  if (!url) return null;
  return appendCheckoutParams(url, ctx);
}

export function canOpenPlanCheckout(plan: Plan, interval: BillingInterval): boolean {
  return isBillingCheckoutEnabled() && !!planCheckoutUrl(plan, interval);
}

export function planActionKind(
  current: Plan,
  target: Plan,
): 'current' | 'upgrade' | 'downgrade' | 'same' {
  if (current === target) return 'current';
  if (planRank(target) > planRank(current)) return 'upgrade';
  if (planRank(target) < planRank(current)) return 'downgrade';
  return 'same';
}