import type { ReactNode } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { useRouter } from '../lib/router';
import { isWorkspaceUsable } from '../lib/workspaceAccess';
import { useTenant } from '../lib/useTenant';

export function WorkspaceExpiredGate({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { navigate } = useRouter();
  const { tenant, role, loading } = useTenant();

  if (loading || !tenant || role === 'driver') {
    return <>{children}</>;
  }

  const usable = isWorkspaceUsable({
    plan: tenant.plan,
    billingStatus: tenant.billingStatus,
    trialEndsAt: tenant.trialEndsAt,
  });

  if (usable) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <h1 className="text-xl font-semibold text-slate-900 dark:text-white">{t('trial.expired.title')}</h1>
      <p className="mt-3 max-w-md text-sm text-slate-600 dark:text-slate-400">{t('trial.expired.body')}</p>
      <button
        type="button"
        onClick={() => navigate('settings')}
        className="mt-6 rounded-lg bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ocean-700"
      >
        {t('trial.expired.cta')}
      </button>
    </div>
  );
}