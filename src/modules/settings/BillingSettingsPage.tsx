import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { useTenant } from '../../lib/useTenant';
import { isFeatureAllowed } from '../../lib/planFeatures';
import { PlanPricingCards } from '../billing/PlanPricingCards';
import { PlatformInvoicesPanel } from '../billing/PlatformInvoicesPanel';
import {
  fetchTenantBillingSettings,
  fetchTenantBillingUsage,
  saveTenantBillingSettings,
  type TenantBillingSettings,
  type TenantBillingUsage,
} from '../billing/tenantBilling';
import { ACTIVE_PLAN_BADGE_CLASS } from '../../lib/planConfig';

export function BillingSettingsPage() {
  const { t } = useI18n();
  const { tenant, role } = useTenant();
  const plan = tenant?.plan ?? 'plus';
  const peppolFreightEnterprise = isFeatureAllowed(plan, 'feature.peppolSettings');

  const [usage, setUsage] = useState<TenantBillingUsage | null>(null);
  const [companyLegalName, setCompanyLegalName] = useState('');
  const [companyVat, setCompanyVat] = useState('');
  const [bookkeepingEmail, setBookkeepingEmail] = useState('');
  const [peppolEndpointId, setPeppolEndpointId] = useState('');
  const [peppolScheme, setPeppolScheme] = useState('0208');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canView = role === 'owner' || role === 'dispatcher';
  const canSave = role === 'owner';

  useEffect(() => {
    if (!canView) return;
    void fetchTenantBillingUsage().then(setUsage);
    void fetchTenantBillingSettings().then((s) => {
      setCompanyLegalName(s.companyLegalName ?? '');
      setCompanyVat(s.companyVat ?? '');
      setBookkeepingEmail(s.bookkeepingEmail ?? '');
      setPeppolEndpointId(s.peppolEndpointId ?? '');
      setPeppolScheme(s.peppolScheme);
    });
  }, [canView]);

  if (!canView) {
    return <p className="text-sm text-slate-600 dark:text-slate-400">{t('billing.settings.dispatcherOnly')}</p>;
  }

  const onSave = async () => {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    const payload: TenantBillingSettings = {
      companyLegalName: companyLegalName || null,
      companyVat: companyVat || null,
      bookkeepingEmail: bookkeepingEmail || null,
      peppolEndpointId: peppolEndpointId || null,
      peppolScheme,
    };
    try {
      await saveTenantBillingSettings(payload);
      setMessage(t('billing.settings.saved'));
    } catch {
      setError(t('billing.settings.saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border-2 border-ocean-500 bg-ocean-50 p-3 dark:border-ocean-400 dark:bg-slate-800">
        <span className={ACTIVE_PLAN_BADGE_CLASS}>{t(`plan.${plan}` as 'plan.plus')}</span>
        <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
          {t('billing.settings.planActiveHint', { plan: t(`plan.${plan}` as 'plan.plus') })}
        </p>
      </div>
      <PlanPricingCards currentPlan={plan} canManagePlan={canSave} />
      <PlatformInvoicesPanel canDownload={canSave} />
      {usage && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t('billing.usage.title')}</h2>
          <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">
            {t('billing.usage.count', { count: usage.cmrCountYear, limit: usage.cmrLimitYear })}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('billing.usage.hint')}</p>
        </section>
      )}

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t('billing.settings.title')}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('billing.settings.subtitle')}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{t('billing.settings.subscriptionBillingHint')}</p>

        <label className="block text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-300">{t('billing.settings.companyName')}</span>
          <input
            value={companyLegalName}
            onChange={(e) => setCompanyLegalName(e.target.value)}
            disabled={!canSave}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-300">{t('billing.settings.companyVat')}</span>
          <input
            value={companyVat}
            onChange={(e) => setCompanyVat(e.target.value)}
            disabled={!canSave}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-300">{t('billing.settings.bookkeepingEmail')}</span>
          <input
            type="email"
            value={bookkeepingEmail}
            onChange={(e) => setBookkeepingEmail(e.target.value)}
            disabled={!canSave}
            placeholder="inbox@yuki.be"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>

        <label className="block text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-300">{t('billing.settings.peppolEndpoint')}</span>
          <input
            value={peppolEndpointId}
            onChange={(e) => setPeppolEndpointId(e.target.value)}
            disabled={!canSave}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-300">{t('billing.settings.peppolScheme')}</span>
          <input
            value={peppolScheme}
            onChange={(e) => setPeppolScheme(e.target.value)}
            disabled={!canSave}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>
        {!peppolFreightEnterprise && (
          <p className="text-xs text-amber-800 dark:text-amber-200">{t('billing.settings.peppolLocked')}</p>
        )}

        {canSave && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void onSave()}
            className="rounded-lg bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ocean-700 disabled:opacity-60"
          >
            {saving ? t('common.loading') : t('common.save')}
          </button>
        )}

        {message && <p className="text-sm text-emerald-700 dark:text-emerald-300">{message}</p>}
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </section>
    </div>
  );
}