import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { useAuth } from '../../lib/AuthProvider';
import { useTenant } from '../../lib/useTenant';
import {
  canOpenPlanCheckout,
  isBillingCheckoutEnabled,
  planActionKind,
  planCheckoutUrl,
  salesContactUrl,
} from '../../lib/planCheckout';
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
  canManagePlan?: boolean;
};

const PUBLIC_PLANS: Plan[] = ['start', 'plus', 'pro', 'enterprise'];

export function PlanPricingCards({ currentPlan, canManagePlan = false }: PlanPricingCardsProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const { user } = useAuth();
  const [interval, setInterval] = useState<BillingInterval>('monthly');
  const [notice, setNotice] = useState<string | null>(null);
  const active = normalizePlan(currentPlan);
  const checkoutLive = isBillingCheckoutEnabled();

  const onSelectPlan = (target: Plan) => {
    setNotice(null);
    const action = planActionKind(active, target);
    if (action === 'current') return;

    if (target === 'enterprise' && !canOpenPlanCheckout('enterprise', interval)) {
      const sales = salesContactUrl();
      if (sales) window.open(sales, '_blank', 'noopener,noreferrer');
      return;
    }

    if (!checkoutLive) {
      setNotice(t('billing.pricing.checkoutDisabled'));
      return;
    }

    const checkoutCtx =
      tenant?.id != null
        ? { tenantId: tenant.id, customerEmail: user?.email ?? null }
        : undefined;
    const url = planCheckoutUrl(target, interval, checkoutCtx);
    if (!url) {
      setNotice(t('billing.pricing.checkoutSoon'));
      return;
    }

    if (action === 'downgrade') {
      setNotice(t('billing.pricing.downgradeSupport'));
      return;
    }

    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t('billing.pricing.title')}</h2>
        <label className="flex items-center gap-2 text-sm text-slate-800 dark:text-slate-200">
          <span className={interval === 'monthly' ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'}>{t('billing.pricing.monthly')}</span>
          <input type="checkbox" checked={interval === 'annual'} onChange={(e) => setInterval(e.target.checked ? 'annual' : 'monthly')} />
          <span className={interval === 'annual' ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'}>
            {t('billing.pricing.annual', { pct: Math.round(ANNUAL_DISCOUNT * 100) })}
          </span>
        </label>
      </div>

      {!checkoutLive && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100">
          {t('billing.pricing.checkoutDisabled')}
        </p>
      )}

      <p className="text-xs text-slate-500 dark:text-slate-400">
        {t('billing.pricing.overage', { price: OVERAGE_BUNDLE_EUR, count: OVERAGE_BUNDLE_CMR })}
      </p>

      {active === 'trial' && canManagePlan && (
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('billing.pricing.trialUpgradeHint')}</p>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {active === 'trial' && (
          <PlanCard
            title={t('plan.trial')}
            priceLabel={t('billing.pricing.freeTrial')}
            bullets={[t('billing.pricing.trialBullets')]}
            action="current"
            canManagePlan={canManagePlan}
            onSelect={() => undefined}
          />
        )}
        {PUBLIC_PLANS.map((plan) => (
          <PlanCard
            key={plan}
            plan={plan}
            title={t(`plan.${plan}`)}
            priceEur={PLAN_MONTHLY_EUR[plan]}
            bullets={[t(`billing.pricing.bullets.${plan}` as 'billing.pricing.bullets.start')]}
            action={planActionKind(active, plan)}
            interval={interval}
            canManagePlan={canManagePlan}
            checkoutReady={canOpenPlanCheckout(plan, interval)}
            onSelect={() => onSelectPlan(plan)}
          />
        ))}
      </div>

      {notice && <p className="text-sm text-slate-600 dark:text-slate-400">{notice}</p>}

      <p className="text-xs text-slate-500 dark:text-slate-400">
        {checkoutLive ? t('billing.pricing.checkoutHintLive') : t('billing.pricing.checkoutHint')}
      </p>
    </section>
  );
}

function PlanCard({
  plan,
  title,
  priceEur,
  priceLabel,
  bullets,
  action,
  interval = 'monthly',
  canManagePlan,
  checkoutReady,
  onSelect,
}: {
  plan?: Plan;
  title: string;
  priceEur?: number;
  priceLabel?: string;
  bullets: string[];
  action: 'current' | 'upgrade' | 'downgrade' | 'same';
  interval?: BillingInterval;
  canManagePlan: boolean;
  checkoutReady?: boolean;
  onSelect: () => void;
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

  const isCurrent = action === 'current';
  const isEnterprise = plan === 'enterprise';
  let cta: string | null = null;
  if (canManagePlan && action !== 'current') {
    if (action === 'upgrade') cta = t('billing.pricing.upgrade');
    else if (action === 'downgrade') cta = t('billing.pricing.changePlan');
    else cta = t('billing.pricing.selectPlan');
  }

  return (
    <div
      className={`flex flex-col rounded-xl p-4 ${
        isCurrent
          ? 'border-2 border-ocean-500 bg-ocean-50 shadow-sm dark:border-ocean-400 dark:bg-slate-800 dark:shadow-none dark:ring-1 dark:ring-ocean-500/40'
          : 'border border-slate-200 bg-white dark:border-slate-600 dark:bg-slate-900'
      }`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className={`font-semibold ${isCurrent ? 'text-slate-900 dark:text-white' : 'text-slate-900 dark:text-slate-100'}`}>{title}</h3>
        {isCurrent && (
          <span className="shrink-0 rounded-md bg-ocean-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white dark:bg-ocean-500">
            {t('billing.pricing.current')}
          </span>
        )}
      </div>
      <p className={`mt-2 text-2xl font-semibold ${isCurrent ? 'text-slate-900 dark:text-white' : 'text-slate-900 dark:text-white'}`}>{display}</p>
      <ul
        className={`mt-3 flex-1 list-disc space-y-1 pl-4 text-xs ${
          isCurrent ? 'text-slate-700 dark:text-slate-200' : 'text-slate-600 dark:text-slate-400'
        }`}
      >
        {bullets.map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>

      {cta && (
        <button
          type="button"
          onClick={onSelect}
          className={`mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold ${
            action === 'upgrade' || checkoutReady
              ? 'bg-ocean-600 text-white hover:bg-ocean-700'
              : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100'
          }`}
        >
          {isEnterprise && !checkoutReady ? t('billing.pricing.contactSales') : cta}
          {(action === 'upgrade' && checkoutReady) || isEnterprise ? (
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          ) : null}
        </button>
      )}
    </div>
  );
}