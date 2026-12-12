import { useI18n } from '../../i18n/I18nProvider';
import {
  MATRIX_FEATURES,
  MATRIX_MODULES,
  MATRIX_PLANS,
  matrixFeatureAllowed,
  matrixLimits,
  matrixModuleAllowed,
  type MatrixModule,
} from '../../lib/planMatrix';
import type { Plan } from '../../lib/planConfig';
import type { FeatureKey } from '../../lib/planFeatures';

const MODULE_I18N: Record<MatrixModule, string> = {
  trips: 'superadmin.planMatrix.module.trips',
  dashboard: 'superadmin.planMatrix.module.dashboard',
  driver: 'superadmin.planMatrix.module.driver',
  esg: 'superadmin.planMatrix.module.esg',
  whistleblower: 'superadmin.planMatrix.module.whistleblower',
};

const FEATURE_I18N: Record<FeatureKey, string> = {
  'module.driver': 'superadmin.planMatrix.module.driver',
  'module.esg': 'superadmin.planMatrix.module.esg',
  'module.whistleblower': 'superadmin.planMatrix.module.whistleblower',
  'feature.damagePhotos': 'superadmin.planMatrix.feature.damagePhotos',
  'feature.offlineSync': 'superadmin.planMatrix.feature.offlineSync',
  'feature.archiveStaging': 'superadmin.planMatrix.feature.archiveStaging',
  'feature.webhookArchive': 'superadmin.planMatrix.feature.webhookArchive',
  'feature.googleCalendar': 'superadmin.planMatrix.feature.googleCalendar',
  'feature.ublExport': 'superadmin.planMatrix.feature.ublExport',
  'feature.peppolSettings': 'superadmin.planMatrix.feature.peppolSettings',
  'feature.pdfOrderImport': 'superadmin.planMatrix.feature.pdfOrderImport',
  'feature.customPdfBranding': 'superadmin.planMatrix.feature.customPdfBranding',
};

export function PlanMatrixSection() {
  const { t } = useI18n();

  return (
    <section className="space-y-3">
      <PlanMatrixHeader title={t('superadmin.planMatrix.title')} subtitle={t('superadmin.planMatrix.subtitle')} />

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-900">
            <tr>
              <th className="sticky left-0 z-10 bg-slate-50 px-3 py-2 dark:bg-slate-900">{t('superadmin.planMatrix.colFeature')}</th>
              {MATRIX_PLANS.map((plan) => (
                <th key={plan} className="px-3 py-2 font-mono">
                  {t(`plan.${plan}` as 'plan.plus')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-slate-100 dark:border-slate-800">
              <td className="sticky left-0 z-10 bg-white px-3 py-2 font-medium text-slate-800 dark:bg-slate-950 dark:text-slate-200">
                {t('superadmin.planMatrix.limit.tractors')}
              </td>
              {MATRIX_PLANS.map((plan) => (
                <td key={plan} className="px-3 py-2 text-center text-xs">
                  <LimitCell plan={plan} kind="tractors" />
                </td>
              ))}
            </tr>
            <tr className="border-t border-slate-100 dark:border-slate-800">
              <td className="sticky left-0 z-10 bg-white px-3 py-2 font-medium text-slate-800 dark:bg-slate-950 dark:text-slate-200">
                {t('superadmin.planMatrix.limit.cmr')}
              </td>
              {MATRIX_PLANS.map((plan) => (
                <td key={plan} className="px-3 py-2 text-center text-xs">
                  <LimitCell plan={plan} kind="cmr" />
                </td>
              ))}
            </tr>
            {MATRIX_MODULES.map((mod) => (
              <tr key={mod} className="border-t border-slate-100 dark:border-slate-800">
                <td className="sticky left-0 z-10 bg-white px-3 py-2 text-slate-800 dark:bg-slate-950 dark:text-slate-200">
                  {t(MODULE_I18N[mod] as 'superadmin.planMatrix.module.trips')}
                </td>
                {MATRIX_PLANS.map((plan) => (
                  <td key={plan} className="px-3 py-2 text-center">
                    <BoolCell on={matrixModuleAllowed(plan, mod)} />
                  </td>
                ))}
              </tr>
            ))}
            {MATRIX_FEATURES.map((feature) => (
              <tr key={feature} className="border-t border-slate-100 dark:border-slate-800">
                <td className="sticky left-0 z-10 bg-white px-3 py-2 text-slate-800 dark:bg-slate-950 dark:text-slate-200">
                  {t(FEATURE_I18N[feature] as 'superadmin.planMatrix.feature.damagePhotos')}
                </td>
                {MATRIX_PLANS.map((plan) => (
                  <td key={plan} className="px-3 py-2 text-center">
                    <BoolCell on={matrixFeatureAllowed(plan, feature)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function BoolCell({ on }: { on: boolean }) {
  const { t } = useI18n();
  return (
    <span
      className={
        on
          ? 'inline-flex min-w-[2rem] justify-center font-semibold text-emerald-700 dark:text-emerald-400'
          : 'inline-flex min-w-[2rem] justify-center text-slate-300 dark:text-slate-600'
      }
      aria-label={on ? t('superadmin.planMatrix.yes') : t('superadmin.planMatrix.no')}
    >
      {on ? '✓' : '—'}
    </span>
  );
}

function LimitCell({ plan, kind }: { plan: Plan; kind: 'tractors' | 'cmr' }) {
  const { t } = useI18n();
  const limits = matrixLimits(plan);
  if (kind === 'tractors') {
    if (limits.tractors === null) return <span>{t('superadmin.planMatrix.unlimited')}</span>;
    return <span>{limits.tractors}</span>;
  }
  if (limits.cmr === null) return <span>{t('superadmin.planMatrix.unlimited')}</span>;
  if (limits.cmrIsTrialTotal) {
    return <span>{limits.cmr} ({t('superadmin.planMatrix.trialTotal')})</span>;
  }
  return <span>{limits.cmr}/yr</span>;
}

function PlanMatrixHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <>
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{title}</h2>
      <p className="text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>
    </>
  );
}