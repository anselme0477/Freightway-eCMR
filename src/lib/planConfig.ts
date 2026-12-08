export const PLANS = ['trial', 'start', 'plus', 'pro', 'enterprise'] as const;
export type Plan = (typeof PLANS)[number];

export type BillingInterval = 'monthly' | 'annual';
export type BillingStatus = 'trialing' | 'active' | 'past_due' | 'canceled';

/** Monthly prices EUR excl. VAT */
export const PLAN_MONTHLY_EUR: Record<Plan, number> = {
  trial: 0,
  start: 25,
  plus: 50,
  pro: 100,
  enterprise: 150,
};

export const ANNUAL_DISCOUNT = 0.15;

export function planMonthlyPrice(plan: Plan, interval: BillingInterval): number {
  const base = PLAN_MONTHLY_EUR[plan];
  if (interval === 'annual') return Math.round(base * (1 - ANNUAL_DISCOUNT) * 100) / 100;
  return base;
}

export type PlanLimits = {
  tractors: number | null;
  cmrPerYear: number | null;
  cmrTrialTotal: number | null;
  driversAllowed: boolean;
};

export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  trial: { tractors: 2, cmrPerYear: null, cmrTrialTotal: 30, driversAllowed: true },
  start: { tractors: 1, cmrPerYear: 300, cmrTrialTotal: null, driversAllowed: false },
  plus: { tractors: 3, cmrPerYear: 1000, cmrTrialTotal: null, driversAllowed: true },
  pro: { tractors: 10, cmrPerYear: 2500, cmrTrialTotal: null, driversAllowed: true },
  enterprise: { tractors: null, cmrPerYear: null, cmrTrialTotal: null, driversAllowed: true },
};

export const OVERAGE_BUNDLE_EUR = 15;
export const OVERAGE_BUNDLE_CMR = 100;
export const ENTERPRISE_EXTRA_TRACTOR_EUR = 10;
export const ENTERPRISE_TRACTOR_INCLUDED = 15;

const LEGACY_PLAN_MAP: Record<string, Plan> = {
  starter: 'start',
  professional: 'plus',
  enterprise: 'enterprise',
  trial: 'trial',
  start: 'start',
  plus: 'plus',
  pro: 'pro',
};

export function normalizePlan(value: string | null | undefined): Plan {
  if (!value) return 'start';
  return LEGACY_PLAN_MAP[value] ?? 'start';
}

export function planRank(plan: Plan): number {
  return PLANS.indexOf(plan);
}

export function planMeetsMinimum(current: Plan, minimum: Plan): boolean {
  return planRank(current) >= planRank(minimum);
}