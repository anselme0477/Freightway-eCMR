const VALID_PLANS = new Set(['start', 'plus', 'pro', 'enterprise']);
const VALID_INTERVALS = new Set(['monthly', 'annual']);

export type FreightwayPlanMeta = {
  plan: string | null;
  interval: string | null;
};

export function centsToEur(cents: number | null | undefined): number | null {
  if (cents === null || cents === undefined) return null;
  return Math.round(cents) / 100;
}

export function normalizePlan(plan: string | null | undefined): string | null {
  if (!plan) return null;
  const p = plan.toLowerCase();
  if (p === 'starter') return 'start';
  if (p === 'professional') return 'plus';
  return VALID_PLANS.has(p) ? p : null;
}

export function normalizeInterval(interval: string | null | undefined): string | null {
  if (!interval) return null;
  const v = interval.toLowerCase();
  return VALID_INTERVALS.has(v) ? v : null;
}

export function readPlanMeta(metadata: Record<string, string> | null | undefined): FreightwayPlanMeta {
  if (!metadata) return { plan: null, interval: null };
  return {
    plan: normalizePlan(metadata.freightway_plan ?? metadata.plan),
    interval: normalizeInterval(metadata.freightway_interval ?? metadata.interval),
  };
}

export function mapSubscriptionStatus(stripeStatus: string): string {
  switch (stripeStatus) {
    case 'trialing':
      return 'trialing';
    case 'active':
      return 'active';
    case 'past_due':
    case 'unpaid':
      return 'past_due';
    case 'canceled':
    case 'incomplete_expired':
      return 'canceled';
    default:
      return 'active';
  }
}

export function planLineDescription(plan: string | null, interval: string | null): string {
  const label = plan ? `FreightWay ${plan}` : 'FreightWay subscription';
  const bill = interval === 'annual' ? 'annual' : 'monthly';
  return `${label} (${bill})`;
}