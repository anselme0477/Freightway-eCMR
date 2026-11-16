import { MapPin } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { formatLocation } from '../ecmr/geo';
import type { LocationStamp } from '../ecmr/types';

const GRID_STYLE = {
  backgroundImage:
    'linear-gradient(rgba(100,116,139,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(100,116,139,0.22) 1px, transparent 1px)',
  backgroundSize: '24px 24px',
};

export function EcmrLocationMap({ location }: { location: LocationStamp | null }) {
  const { t } = useI18n();

  return (
    <figure className="space-y-2">
      <div className="relative h-44 overflow-hidden rounded-xl border border-slate-300 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
        <div className="absolute inset-0" style={GRID_STYLE} aria-hidden="true" />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
          {location ? (
            <>
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ocean-600 text-white shadow-lg">
                <MapPin className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="rounded-md bg-white px-3 py-1 text-sm font-semibold text-slate-900 shadow dark:bg-slate-900 dark:text-white">
                {formatLocation(location)}
              </p>
            </>
          ) : (
            <>
              <MapPin className="h-6 w-6 text-slate-600 dark:text-slate-300" aria-hidden="true" />
              <p className="rounded-md bg-white px-3 py-1 text-sm font-medium text-slate-700 shadow dark:bg-slate-900 dark:text-slate-200">
                {t('map.empty')}
              </p>
            </>
          )}
        </div>
      </div>
      <figcaption className="text-xs text-slate-600 dark:text-slate-400">{t('map.caption')}</figcaption>
    </figure>
  );
}
