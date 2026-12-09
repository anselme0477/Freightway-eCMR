import { useState } from 'react';
import { CheckCircle2, ClipboardList } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { EcmrStatusBadge } from '../ecmr/EcmrStatusBadge';
import { completeDriverDuty } from '../ecmr/ecmrRemote';
import type { EcmrOrder } from '../ecmr/types';
import type { DriverAssignmentsStatus } from './useDriverAssignments';

const MAX_ACTIVE = 5;

type Props = {
  orders: EcmrOrder[];
  status: DriverAssignmentsStatus;
  onDutyCompleted: () => void;
};

export function DriverAssignmentsPanel({ orders, status, onDutyCompleted }: Props) {
  const { t } = useI18n();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleEndDuty = async (order: EcmrOrder) => {
    setBusyId(order.id);
    setError(null);
    try {
      await completeDriverDuty(order.id);
      onDutyCompleted();
    } catch {
      setError(t('driver.duty.error'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-3 rounded-xl border border-ocean-200 border-l-4 border-l-brand-500 bg-gradient-to-br from-ocean-50/80 to-white p-5 shadow-sm dark:border-ocean-800 dark:border-l-brand-500 dark:from-ocean-950/40 dark:to-slate-900/50 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="inline-flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
            <ClipboardList className="h-5 w-5 text-ocean-700 dark:text-ocean-300" aria-hidden="true" />
            {t('driver.assignments.title')}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t('driver.assignments.subtitle')}</p>
        </div>
        <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-900 dark:text-slate-300">
          {t('driver.assignments.count', { n: orders.length, max: MAX_ACTIVE })}
        </span>
      </div>

      {status === 'loading' && (
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('common.loading')}</p>
      )}

      {status === 'error' && (
        <p role="alert" className="text-sm font-medium text-danger-700 dark:text-danger-300">
          {t('common.connectionError')}
        </p>
      )}

      {status === 'ready' && orders.length === 0 && (
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('driver.noTrips')}</p>
      )}

      {error && (
        <p role="alert" className="text-sm font-medium text-danger-700 dark:text-danger-300">
          {error}
        </p>
      )}

      {orders.length > 0 && (
        <ul className="space-y-3">
          {orders.map((order) => (
            <li
              key={order.id}
              className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono text-sm font-semibold text-slate-900 dark:text-white">{order.referenceNumber}</p>
                  <p className="truncate text-sm text-slate-600 dark:text-slate-400">
                    {order.truckLicensePlate}
                    {order.trailerLicensePlate ? ` · ${order.trailerLicensePlate}` : ''}
                  </p>
                  {order.cargoDetails ? (
                    <p className="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">{order.cargoDetails}</p>
                  ) : null}
                </div>
                <EcmrStatusBadge status={order.status} />
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`#driver/sign?ref=${encodeURIComponent(order.referenceNumber)}`}
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-ocean-600 px-4 py-2 text-sm font-semibold text-ocean-700 dark:text-ocean-300"
                >
                  {t('driver.sign.open')}
                </a>
                <button
                  type="button"
                  disabled={busyId === order.id}
                  onClick={() => void handleEndDuty(order)}
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-900 disabled:opacity-60 dark:bg-slate-700 dark:hover:bg-slate-600"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {t('driver.duty.complete')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}