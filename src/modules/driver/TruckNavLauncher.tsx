import { Navigation } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { buildTruckNavOptions, openTruckNav, type TruckNavApp } from '../ecmr/truckNav';
import type { LocationStamp } from '../ecmr/types';

const APP_LABEL_KEY: Record<TruckNavApp, 'nav.app.sygic' | 'nav.app.geo' | 'nav.app.google' | 'nav.app.waze'> = {
  sygic: 'nav.app.sygic',
  geo: 'nav.app.geo',
  google: 'nav.app.google',
  waze: 'nav.app.waze',
};

type TruckNavLauncherProps = {
  destination: LocationStamp | null;
  label: string;
};

export function TruckNavLauncher({ destination, label }: TruckNavLauncherProps) {
  const { t } = useI18n();

  if (!destination) return null;
  const options = buildTruckNavOptions(destination, label);

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
      <p className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        <Navigation className="h-4 w-4" aria-hidden="true" />
        {t('nav.title')}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => (
          <button
            key={option.app}
            type="button"
            onClick={() => openTruckNav(option)}
            className="min-h-12 rounded-lg bg-ocean-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-ocean-700 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
          >
            {t(APP_LABEL_KEY[option.app])}
          </button>
        ))}
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">{t('nav.hint')}</p>
    </div>
  );
}
