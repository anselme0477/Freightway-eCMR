import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { useTenant } from '../../lib/useTenant';
import { useEcmrStore } from '../ecmr/EcmrStore';
import { createEcmrOrder } from '../ecmr/createOrder';
import { clearOfflineQueue, readOfflineQueue, writeOfflineQueue } from '../ecmr/offlineQueue';
import { captureLocation } from '../ecmr/geo';
import { insertEcmrAuditLog } from '../ecmr/ecmrAudit';
import { flushAuditQueue, queueAuditLog, useAuditQueueSync } from '../ecmr/auditQueue';
import { insertEcmr, toEcmrInsert, uploadEcmrPhoto } from '../ecmr/ecmrRemote';
import { buildFieldNote, type FieldNoteDraft } from '../ecmr/fieldNotes';
import type { EcmrOrder, NewEcmrInput } from '../ecmr/types';
import { ArrivalCheckIn } from './ArrivalCheckIn';
import { EcmrSubmitForm } from './EcmrSubmitForm';
import { GeoIndicator } from './GeoIndicator';
import { OfflineBanner, OfflineModeToggle } from './OfflineControls';
import { SubmissionSuccess } from './SubmissionSuccess';


type Phase =
  | { kind: 'form' }
  | { kind: 'uploading'; order: EcmrOrder }
  | { kind: 'error'; order: EcmrOrder; photo: File | null }
  | { kind: 'success'; order: EcmrOrder; offline: boolean };

const SYNC_NOTICE_MS = 4000;

export function DriverPage() {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const { addOrder, ingestOrders, orders } = useEcmrStore();
  const [phase, setPhase] = useState<Phase>({ kind: 'form' });
  const [offline, setOffline] = useState(false);
  const [queuedCount, setQueuedCount] = useState(() => readOfflineQueue().length);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const handleAuditSynced = useCallback((flushed: number) => {
    setSyncNotice(t('driver.audit.synced', { n: flushed }));
  }, [t]);
  useAuditQueueSync(handleAuditSynced);

  useEffect(() => {
    if (!syncNotice) return;
    const timer = window.setTimeout(() => setSyncNotice(null), SYNC_NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [syncNotice]);

  const handleOfflineChange = (next: boolean) => {
    setOffline(next);
    if (next) return;

    void flushAuditQueue();
    const queued = readOfflineQueue();
    if (queued.length === 0) return;
    ingestOrders(queued);
    clearOfflineQueue();
    setQueuedCount(0);
    setSyncNotice(t('driver.offline.synced', { n: queued.length }));
  };

  const handleSubmit = async (input: NewEcmrInput, noteDraft: FieldNoteDraft, photo: File | null) => {
    setLocating(true);
    const geo = await captureLocation();
    setLocating(false);
    const location = geo.ok ? geo.stamp : null;
    const order = createEcmrOrder(input, location, buildFieldNote('submission', noteDraft, new Date().toISOString()));
    if (geo.ok && tenant) {
      const auditEntry = {
        tenantId: tenant.id,
        ecmrId: null,
        referenceNumber: order.referenceNumber,
        event: 'submission' as const,
        role: null,
        latitude: geo.stamp.lat,
        longitude: geo.stamp.lng,
        accuracyM: geo.accuracyM,
        capturedAt: geo.stamp.capturedAt,
      };
      insertEcmrAuditLog(auditEntry).catch(() => {
        queueAuditLog(auditEntry);
      });
    }
    if (offline) {
      const queue = [...readOfflineQueue(), order];
      writeOfflineQueue(queue);
      setQueuedCount(queue.length);
      setPhase({ kind: 'success', order, offline: true });
      return;
    }
    await sendOrder(order, photo);
  };

  const sendOrder = async (order: EcmrOrder, photo: File | null) => {
    if (!tenant) return;
    setPhase({ kind: 'uploading', order });
    try {
      const documentUrl = photo ? await uploadEcmrPhoto(photo) : null;
      const row = await insertEcmr(toEcmrInsert(tenant.id, order, documentUrl));
      const saved = { ...order, id: row.id, documentUrls: documentUrl ? [documentUrl] : order.documentUrls };
      addOrder(saved);
      setPhase({ kind: 'success', order: saved, offline: false });
    } catch {
      setPhase({ kind: 'error', order, photo });
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-ocean-700 dark:text-ocean-300">{t('app.name')}</p>
        <h1 className="text-2xl font-semibold leading-tight sm:text-3xl">{t('driver.title')}</h1>
        <p className="text-base text-slate-600 dark:text-slate-400">{t('driver.subtitle')}</p>
        <a
          href="#driver/sign"
          className="inline-flex min-h-12 items-center whitespace-nowrap rounded-lg border border-slate-300 px-5 py-3 text-base font-semibold text-slate-800 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-600 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          {t('driver.sign.open')}
        </a>
      </header>

      {offline && <OfflineBanner queuedCount={queuedCount} />}

      {phase.kind === 'form' && (
        <>
          <OfflineModeToggle checked={offline} onChange={handleOfflineChange} />
          {locating && <GeoIndicator location={null} pending />}
          <ArrivalCheckIn orders={orders} />
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <EcmrSubmitForm onSubmit={handleSubmit} busy={locating} />
          </section>
        </>
      )}

      {phase.kind === 'uploading' && (
        <section role="status" className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-xl font-semibold">{t('driver.upload.title')}</h2>
          <p className="mt-2 text-base text-slate-600 dark:text-slate-400">{t('common.loading')}</p>
        </section>
      )}

      {phase.kind === 'error' && (
        <section className="space-y-4 rounded-xl border border-danger-200 bg-danger-50 p-6 dark:border-danger-700 dark:bg-danger-900/40">
          <p role="alert" className="text-base font-medium text-danger-700 dark:text-danger-300">
            {t('common.connectionError')}
          </p>
          <button
            type="button"
            onClick={() => void sendOrder(phase.order, phase.photo)}
            className="inline-flex min-h-12 items-center rounded-lg bg-ocean-600 px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-ocean-700 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
          >
            {t('common.retry')}
          </button>
        </section>
      )}

      {phase.kind === 'success' && (
        <SubmissionSuccess
          order={phase.order}
          offline={phase.offline}
          onNew={() => setPhase({ kind: 'form' })}
        />
      )}

      {syncNotice && (
        <p
          role="status"
          className="animate-fade-in fixed bottom-4 left-4 right-4 z-40 mx-auto max-w-md rounded-xl bg-success-700 px-5 py-4 text-center text-base font-semibold text-white shadow-lg"
        >
          {syncNotice}
        </p>
      )}
    </div>
  );
}
