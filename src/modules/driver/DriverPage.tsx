import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { useTenant } from '../../lib/useTenant';
import { DriverAssignmentsPanel } from './DriverAssignmentsPanel';
import { useDriverAssignments } from './useDriverAssignments';
import { useEcmrStore } from '../ecmr/EcmrStore';
import { createEcmrOrder } from '../ecmr/createOrder';
import { captureLocation } from '../ecmr/geo';
import { insertEcmrAuditLog } from '../ecmr/ecmrAudit';
import { queueAuditLog, useAuditQueueSync } from '../ecmr/auditQueue';
import { syncDriverOutbox, pendingOutboxCounts } from '../ecmr/driverSync';
import { assertCanCreateEcmr } from '../billing/ecmrUsageGate';
import { insertEcmr, toEcmrInsert, uploadEcmrPhoto } from '../ecmr/ecmrRemote';
import { enqueueSubmission, photoFileToStored } from '../ecmr/pendingSubmissions';
import { buildFieldNote, type FieldNoteDraft } from '../ecmr/fieldNotes';
import type { EcmrOrder, NewEcmrInput } from '../ecmr/types';
import { ArrivalCheckIn } from './ArrivalCheckIn';
import { DriverOutboxPanel } from './DriverOutboxPanel';
import { EcmrSubmitForm } from './EcmrSubmitForm';
import { GeoIndicator } from './GeoIndicator';
import { OfflineBanner, OfflineModeToggle } from './OfflineControls';
import { SubmissionSuccess } from './SubmissionSuccess';
import { useDriverConnectivity } from './useDriverConnectivity';

type Phase =
  | { kind: 'form' }
  | { kind: 'uploading'; order: EcmrOrder }
  | { kind: 'error'; order: EcmrOrder; photo: File | null }
  | { kind: 'success'; order: EcmrOrder; offline: boolean };

const SYNC_NOTICE_MS = 5000;

export function DriverPage() {
  const { t } = useI18n();
  const { tenant, role } = useTenant();
  const { addOrder, ingestOrders, orders } = useEcmrStore();
  const isDriverRole = role === 'driver';
  const { status: assignmentsStatus, refresh: refreshAssignments } = useDriverAssignments(isDriverRole);
  const assignedOrders = isDriverRole ? orders : [];
  const arrivalOrders = isDriverRole ? assignedOrders : orders;
  const { browserOnline, simulateOffline, setSimulateOffline, effectiveOffline } = useDriverConnectivity();
  const [phase, setPhase] = useState<Phase>({ kind: 'form' });
  const [outboxCount, setOutboxCount] = useState(() => pendingOutboxCounts().submissions);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const refreshOutboxCount = useCallback(() => {
    setOutboxCount(pendingOutboxCounts().submissions);
  }, []);

  const runSync = useCallback(async () => {
    if (!tenant || !browserOnline) return;
    setSyncing(true);
    try {
      const result = await syncDriverOutbox(tenant.id);
      if (result.syncedOrders.length > 0) {
        ingestOrders(result.syncedOrders);
      }
      refreshOutboxCount();
      const total =
        result.submissionsSynced + result.signaturesSynced + result.auditsSynced;
      if (total > 0) {
        setSyncNotice(t('driver.sync.done', { n: total }));
      } else if (result.submissionsFailed + result.signaturesFailed > 0) {
        setSyncNotice(t('driver.sync.partial'));
      }
    } finally {
      setSyncing(false);
    }
  }, [tenant, browserOnline, ingestOrders, refreshOutboxCount, t]);

  const handleAuditSynced = useCallback(
    (flushed: number) => {
      if (flushed > 0) setSyncNotice(t('driver.audit.synced', { n: flushed }));
    },
    [t],
  );
  useAuditQueueSync(handleAuditSynced);

  useEffect(() => {
    if (!syncNotice) return;
    const timer = window.setTimeout(() => setSyncNotice(null), SYNC_NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [syncNotice]);

  const wasOnlineRef = useRef(browserOnline);
  const didInitialSyncRef = useRef(false);
  useEffect(() => {
    if (!tenant) return;
    const cameOnline = browserOnline && !wasOnlineRef.current;
    wasOnlineRef.current = browserOnline;
    if (!browserOnline) return;
    if (cameOnline) {
      void runSync();
      return;
    }
    if (!didInitialSyncRef.current) {
      didInitialSyncRef.current = true;
      const pending = pendingOutboxCounts();
      if (pending.submissions + pending.signatures > 0) void runSync();
    }
  }, [browserOnline, tenant, runSync]);

  const handleSimulateChange = (next: boolean) => {
    setSimulateOffline(next);
    if (!next && browserOnline) void runSync();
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
      if (effectiveOffline) {
        queueAuditLog(auditEntry);
      } else {
        insertEcmrAuditLog(auditEntry).catch(() => {
          queueAuditLog(auditEntry);
        });
      }
    }
    if (effectiveOffline) {
      const storedPhoto = photo ? await photoFileToStored(photo).catch(() => null) : null;
      enqueueSubmission(order, storedPhoto);
      refreshOutboxCount();
      setPhase({ kind: 'success', order, offline: true });
      return;
    }
    await sendOrder(order, photo);
  };

  const sendOrder = async (order: EcmrOrder, photo: File | null) => {
    if (!tenant) return;
    setPhase({ kind: 'uploading', order });
    try {
      await assertCanCreateEcmr();
      const documentUrl = photo ? await uploadEcmrPhoto(photo, tenant.id) : null;
      const row = await insertEcmr(toEcmrInsert(tenant.id, order, documentUrl));
      const saved = { ...order, id: row.id, documentUrls: documentUrl ? [documentUrl] : order.documentUrls };
      addOrder(saved);
      setPhase({ kind: 'success', order: saved, offline: false });
    } catch {
      if (!browserOnline) {
        const storedPhoto = photo ? await photoFileToStored(photo).catch(() => null) : null;
        enqueueSubmission(order, storedPhoto);
        refreshOutboxCount();
        setPhase({ kind: 'success', order, offline: true });
        return;
      }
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

      {isDriverRole && (
        <DriverAssignmentsPanel
          orders={assignedOrders}
          status={assignmentsStatus}
          onDutyCompleted={refreshAssignments}
        />
      )}

      {(effectiveOffline || outboxCount > 0) && <OfflineBanner queuedCount={outboxCount} />}

      <DriverOutboxPanel browserOnline={browserOnline} syncing={syncing} onSync={() => void runSync()} />

      {phase.kind === 'form' && (
        <>
          <OfflineModeToggle checked={simulateOffline} onChange={handleSimulateChange} />
          {locating && <GeoIndicator location={null} pending />}
          <ArrivalCheckIn orders={arrivalOrders} />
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