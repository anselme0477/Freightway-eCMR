import { Search } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { ECMR_STATUSES, type EcmrStatus } from '../ecmr/types';
import { STATUS_LABEL_KEY } from '../ecmr/status';
import type { EcmrFilters } from './filterOrders';

type EcmrFiltersBarProps = {
  filters: EcmrFilters;
  onChange: (next: EcmrFilters) => void;
};

const fieldClass =
  'mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500';

export function EcmrFiltersBar({ filters, onChange }: EcmrFiltersBarProps) {
  const { t } = useI18n();

  return (
    <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] sm:p-5">
      <label className="block text-sm font-medium text-slate-600 dark:text-slate-400">
        {t('dash.filter.status')}
        <select
          className={fieldClass}
          value={filters.status}
          onChange={(event) => onChange({ ...filters, status: event.target.value as EcmrStatus | 'all' })}
        >
          <option value="all">{t('dash.filter.all')}</option>
          {ECMR_STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(STATUS_LABEL_KEY[status])}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm font-medium text-slate-600 dark:text-slate-400">
        {t('dash.filter.search')}
        <span className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            className={`${fieldClass} pl-9`}
            value={filters.query}
            placeholder={t('dash.filter.searchPlaceholder')}
            onChange={(event) => onChange({ ...filters, query: event.target.value })}
            autoComplete="off"
          />
        </span>
      </label>
    </div>
  );
}
