import { useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import {
  ANNUAL_DISCOUNT,
  OVERAGE_BUNDLE_CMR,
  OVERAGE_BUNDLE_EUR,
  PLAN_MONTHLY_EUR,
  normalizePlan,
  type BillingInterval,
  type Plan,
} from '../../lib/planConfig';

type PlanPricingCardsProps = {
  currentPlan: string;
};

const PUBLIC_PLANS: Plan[] = ['start', 'plus', 'pro', 'enterprise'];

export function PlanPricingCards({ currentPlan }: PlanPricingCardsProps) {
  const { t } = useI18n();
  const [interval, setInterval] = useState<BillingInterval>('monthly');
  const active = normalizePlan(currentPlan);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{t('billing.pricing.title')}</h2>
        <label className="flex items-center gap-2 text-sm">
          <span className={interval === 'monthly' ? 'font-semibold' : 'text-slate-500'}>{t('billing.pricing.monthly')}</span>
          <input type="checkbox" checked={interval === 'annual'} onChange={(e) => setInterval(e.target.checked ? 'annual' : 'monthly')} />
          <span className={interval === 'annual' ? 'font-semibold' : 'text-slate-500'}>
            {t('billing.pricing.annual', { pct: Math.round(ANNUAL_DISCOUNT * 100) })}
          </span>
        </label>
      </div>
      <p className="text-xs text-slate-500">
        {t('billing.pricing.overage', { price: OVERAGE_BUNDLE_EUR, count: OVERAGE_BUNDLE_CMR })}
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {active === 'trial' && (
          <PlanCard
            title={t('plan.trial')}
            priceLabel={t('billing.pricing.freeTrial')}
            bullets={[t('billing.pricing.trialBullets')]}
            current
          />
        )}
        {PUBLIC_PLANS.map((plan) => (
          <PlanCard
            key={plan}
            title={t(`plan.${plan}`)}
            priceEur={PLAN_MONTHLY_EUR[plan]}
            bullets={[t(`billing.pricing.bullets.${plan}` as 'billing.pricing.bullets.start')]}
            current={active === plan}
            interval={interval}
          />
        ))}
      </div>
      <p className="text-xs text-slate-500">{t('billing.pricing.checkoutHint')}</p>
    </section>
  );
}

function PlanCard({
  title,
  priceEur,
  priceLabel,
  bullets,
  current,
  interval = 'monthly',
}: {
  title: string;
  priceEur?: number;
  priceLabel?: string;
  bullets: string[];
  current: boolean;
  interval?: BillingInterval;
}) {
  const { t } = useI18n();
  const monthly = priceEur ?? 0;
  const display =
    priceLabel ??
    (monthly === 0
      ? '€0'
      : interval === 'annual'
        ? `€${(monthly * (1 - ANNUAL_DISCOUNT)).toFixed(0)}/mo`
        : `€${monthly}/mo`);

  return (
    <div
      className={`rounded-xl border p-4 ${current ? 'border-ocean-500 bg-ocean-50/50 dark:bg-ocean-950/30' : 'border-slate-200 dark:border-slate-800'}`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-semibold text-slate-900 dark:text-white">{title}</h3>
        {current && (
          <span className="text-xs font-semibold uppercase text-ocean-700 dark:text-ocean-300">{t('billing.pricing.current')}</span>
        )}
      </div>
      <p className="mt-2 text-2xl font-semibold">{display}</p>
      <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-400">
        {bullets.map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>
    </div>
  );
}