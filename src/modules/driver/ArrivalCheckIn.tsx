import { useState } from 'react';
import { MapPin } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { useTenant } from '../../lib/useTenant';
import { captureLocation } from '../ecmr/geo';
import { insertEcmrAuditLog } from '../ecmr/ecmrAudit';
import { queueAuditLog, readAuditQueue } from '../ecmr/auditQueue';
import { isLegallySigned } from '../ecmr/signatures';
import type { AuditEvent } from '../ecmr/ecmrAudit';
import type { EcmrOrder } from '../ecmr/types';

type ArrivalCheckInProps = {
  orders: EcmrOrder[];
};

type CheckState = { id: string; kind: 'ok' | 'gps' | 'queued' | 'failed' } | null;

export function ArrivalCheckIn({ orders }: ArrivalCheckInProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const [pendingCount, setPendingCount] = useState(() => readAuditQueue().length);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [check, setCheck] = useState<CheckState>(null);
  const open = orders.filter((order) => !isLegallySigned(order)).slice(0, 5);

  if (open.length === 0) return null;

  const recordArrival = async (order: EcmrOrder, event: Extract<AuditEvent, 'arrived_loading' | 'arrived_unloading'>) => {
    setBusyId(order.id);
    setCheck(null);
    const capturedAt = new Date().toISOString();
    const geo = await captureLocation();
    if (!tenant) return;
    try {
      const auditEntry = {
        tenantId: tenant.id,
        ecmrId: order.id,
        referenceNumber: order.referenceNumber,
        event,
        role: null,
        latitude: geo.ok ? geo.stamp.lat : null,
        longitude: geo.ok ? geo.stamp.lng : null,
        accuracyM: geo.ok ? geo.accuracyM : null,
        capturedAt,
      };
      await insertEcmrAuditLog(auditEntry);
      setCheck({ id: order.id, kind: geo.ok ? 'ok' : 'gps' });
    } catch {
      setPendingCount(queueAuditLog({
        tenantId: tenant.id,
        ecmrId: order.id,
        referenceNumber: order.referenceNumber,
        event,
        role: null,
        latitude: geo.ok ? geo.stamp.lat : null,
        longitude: geo.ok ? geo.stamp.lng : null,
        accuracyM: geo.ok ? geo.accuracyM : null,
        capturedAt,
      }));
      setCheck({ id: order.id, kind: 'queued' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      <h2 className="inline-flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
        <MapPin className="h-5 w-5 text-ocean-700 dark:text-ocean-300" aria-hidden="true" />
        {t('driver.arrival.title')}
      </h2>
      <p className="text-sm text-slate-600 dark:text-slate-400">{t('driver.arrival.subtitle')}</p>
      <ul className="space-y-3">
        {open.map((order) => (
          <li key={order.id} className="space-y-2 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
            <div>
              <p className="font-mono text-sm font-semibold text-slate-900 dark:text-white">{order.referenceNumber}</p>
              <p className="truncate text-sm text-slate-600 dark:text-slate-400">{order.cargoDetails || '\u00a0'}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busyId === order.id}
                onClick={() => void recordArrival(order, 'arrived_loading')}
                className="min-h-12 rounded-lg bg-ocean-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-ocean-700 focus:outline-none focus:ring-2 focus:ring-ocean-500 disabled:opacity-60"
              >
                {t('driver.arrival.loading')}
              </button>
              <button
                type="button"
                disabled={busyId === order.id}
                onClick={() => void recordArrival(order, 'arrived_unloading')}
                className="min-h-12 rounded-lg border border-ocean-600 px-3 py-2 text-sm font-semibold text-ocean-700 transition-colors hover:bg-ocean-50 focus:outline-none focus:ring-2 focus:ring-ocean-500 disabled:opacity-60 dark:border-ocean-400 dark:text-ocean-300 dark:hover:bg-ocean-900/40"
              >
                {t('driver.arrival.unloading')}
              </button>
            </div>
            {busyId === order.id && (
              <p role="status" className="text-sm font-medium text-slate-600 dark:text-slate-300">
                {t('geo.capturing')}
              </p>
            )}
            {check && check.id === order.id && check.kind === 'ok' && (
              <p role="status" className="text-sm font-medium text-success-700 dark:text-success-500">
                {t('driver.arrival.recorded')}
              </p>
            )}
            {check && check.id === order.id && check.kind === 'queued' && (
              <p role="status" className="text-sm font-medium text-amber-700 dark:text-amber-500">
                {t('driver.audit.queued', { n: pendingCount })}
              </p>
            )}
            {check && check.id === order.id && check.kind === 'gps' && (
              <p role="status" className="text-sm font-medium text-amber-700 dark:text-amber-500">
                {t('driver.arrival.recordedNoGps')}
              </p>
            )}
            {check && check.id === order.id && check.kind === 'failed' && (
              <p role="alert" className="text-sm font-medium text-danger-700 dark:text-danger-300">
                {t('driver.arrival.failed')}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
