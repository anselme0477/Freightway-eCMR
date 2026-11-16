import { LocateFixed, LoaderCircle } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { formatLocation } from '../ecmr/geo';
import type { LocationStamp } from '../ecmr/types';

type GeoIndicatorProps = {
  location: LocationStamp | null;
  pending: boolean;
};

export function GeoIndicator({ location, pending }: GeoIndicatorProps) {
  const { t } = useI18n();

  if (pending) {
    return (
      <p
        role="status"
        className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
      >
        <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
        {t('geo.capturing')}
      </p>
    );
  }

  if (!location) return null;

  return (
    <p className="animate-fade-in inline-flex max-w-full items-center gap-2 rounded-full border border-success-600 bg-success-50 px-3 py-1.5 text-sm font-semibold text-success-800 dark:border-success-500 dark:bg-success-500/10 dark:text-success-500">
      <LocateFixed className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
      <span className="truncate">{t('geo.recorded', { place: formatLocation(location) })}</span>
    </p>
  );
}
