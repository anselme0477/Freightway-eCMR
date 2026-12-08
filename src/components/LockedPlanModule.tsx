import { Lock } from 'lucide-react';
import { useI18n, type TranslationKey } from '../i18n/I18nProvider';
import { type Plan } from '../lib/planConfig';
import { minimumPlanForFeature, type FeatureKey } from '../lib/planFeatures';
import { useRouter } from '../lib/router';

const MODULE_FEATURE: Record<'driver' | 'esg' | 'whistleblower', FeatureKey> = {
  driver: 'module.driver',
  esg: 'module.esg',
  whistleblower: 'module.whistleblower',
};

const MESSAGE_KEY: Record<'driver' | 'esg' | 'whistleblower', TranslationKey> = {
  driver: 'lock.driver.body',
  esg: 'lock.esg.body',
  whistleblower: 'lock.whistleblower.body',
};

export function LockedPlanModule({ module }: { module: 'driver' | 'esg' | 'whistleblower' }) {
  const { t } = useI18n();
  const { navigate } = useRouter();
  const minPlan: Plan = minimumPlanForFeature(MODULE_FEATURE[module]);

  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-600">
        <Lock className="h-6 w-6" aria-hidden="true" />
      </span>
      <div className="max-w-md space-y-2">
        <p className="text-sm font-semibold text-slate-900 dark:text-white">{t(`lock.${module}.title`)}</p>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t(MESSAGE_KEY[module])}</p>
        <p className="text-xs text-slate-500">
          {t('lock.requiredPlan', { plan: t(`plan.${minPlan}`) })}
        </p>
      </div>
      <button
        type="button"
        onClick={() => navigate('settings')}
        className="rounded-lg bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ocean-700"
      >
        {t('lock.viewBilling')}
      </button>
    </div>
  );
}