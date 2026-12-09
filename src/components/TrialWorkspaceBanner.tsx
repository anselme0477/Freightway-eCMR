import { useI18n } from '../i18n/I18nProvider';
import { useRouter } from '../lib/router';
import { isTrialPlan, type WorkspaceBilling } from '../lib/workspaceAccess';
import { useTenant } from '../lib/useTenant';

export function TrialWorkspaceBanner() {
  const { t } = useI18n();
  const { navigate } = useRouter();
  const { tenant, role } = useTenant();

  if (!tenant || role === 'driver') {
    return null;
  }

  const billing: WorkspaceBilling = {
    plan: tenant.plan,
    billingStatus: tenant.billingStatus,
    trialEndsAt: tenant.trialEndsAt,
  };

  if (!isTrialPlan(billing)) {
    return null;
  }

  return (
    <a
      href="#settings"
      onClick={(event) => {
        event.preventDefault();
        navigate('settings');
      }}
      className="block border-b border-ocean-200 bg-gradient-to-r from-ocean-50 to-white px-4 py-3 text-sm text-ocean-950 hover:from-ocean-100 dark:border-ocean-900 dark:from-ocean-950/60 dark:to-slate-950 dark:text-ocean-100"
    >
      <p className="font-semibold">{t('trial.banner.title')}</p>
      <p className="mt-1 text-ocean-900/90 dark:text-ocean-100/90">{t('trial.banner.body')}</p>
      <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-ocean-700 dark:text-ocean-300">
        {t('trial.banner.cta')}
      </p>
    </a>
  );
}