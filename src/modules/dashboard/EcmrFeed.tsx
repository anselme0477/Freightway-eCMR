import { useI18n } from '../../i18n/I18nProvider';
import { formatTimestamp } from '../ecmr/format';
import { EcmrStatusBadge } from '../ecmr/EcmrStatusBadge';
import { LegalBadge } from '../ecmr/LegalBadge';
import { isLegallySigned } from '../ecmr/signatures';
import type { EcmrOrder } from '../ecmr/types';

type EcmrFeedProps = {
  orders: EcmrOrder[];
  loading: boolean;
  flashedIds: ReadonlySet<string>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCreateFirst?: () => void;
};

export function EcmrFeed({ orders, loading, flashedIds, selectedId, onSelect, onCreateFirst }: EcmrFeedProps) {
  const { t } = useI18n();

  if (loading) {
    return (
      <p role="status" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        {t('common.loading')}
      </p>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('dash.empty')}</p>
        <p className="mt-2 text-xs text-slate-500">{t('dash.emptyHint')}</p>
        {onCreateFirst && (
          <button
            type="button"
            onClick={onCreateFirst}
            className="mt-4 rounded-lg bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ocean-700"
          >
            {t('dash.emptyCta')}
          </button>
        )}
      </div>
    );
  }

  return (
    <ul className="space-y-3" aria-label={t('dash.feed.label')}>
      {orders.map((order) => {
        const selected = order.id === selectedId;
        return (
          <li key={order.id} className="animate-fade-in">
            <button
              type="button"
              onClick={() => onSelect(order.id)}
              aria-pressed={selected}
              className={`flex w-full flex-col gap-3 rounded-xl border bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-px hover:border-ocean-400 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:bg-slate-900 dark:hover:border-ocean-500 sm:flex-row sm:items-center sm:justify-between sm:gap-6 ${
                selected ? 'border-ocean-600 ring-1 ring-ocean-600 dark:border-ocean-500' : 'border-slate-200 dark:border-slate-800'
              } ${flashedIds.has(order.id) ? 'animate-row-flash' : ''}`}
            >
              <span className="min-w-0 space-y-1.5">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white">{order.referenceNumber}</span>
                  {order.approvedAt && (
                    <span className="rounded-full bg-success-100 px-2 py-0.5 text-xs font-semibold text-success-700 dark:bg-success-500/20 dark:text-success-500">
                      {t('dash.approved')}
                    </span>
                  )}
                  {isLegallySigned(order) && <LegalBadge />}
                </span>
                <span className="block font-mono text-sm text-slate-700 dark:text-slate-300">
                  {order.truckLicensePlate}
                  {order.trailerLicensePlate && <span className="text-slate-500 dark:text-slate-400"> / {order.trailerLicensePlate}</span>}
                </span>
                <span className="block truncate text-sm text-slate-600 dark:text-slate-400">
                  {order.driverName || t('dash.noDriver')}
                </span>
              </span>

              <span className="flex flex-row-reverse items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-2">
                <EcmrStatusBadge status={order.status} />
                <time dateTime={order.timestamp} className="text-xs text-slate-500 dark:text-slate-400">
                  {formatTimestamp(order.timestamp)}
                </time>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
