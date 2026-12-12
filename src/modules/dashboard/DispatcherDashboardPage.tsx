import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, QrCode, Radio } from 'lucide-react';
import { canUseDispatch } from '../../lib/appRoles';
import { useTenant } from '../../lib/useTenant';
import { useI18n } from '../../i18n/I18nProvider';
import { useEcmrStore } from '../ecmr/EcmrStore';
import type { EcmrOrder, EcmrStatus } from '../ecmr/types';
import { activateEcmr, approveEcmr, duplicateEcmr, mergeRowIntoOrder, updateEcmrStatus } from '../ecmr/ecmrRemote';
import type { EcmrQrScan } from '../ecmr/ecmrQr';
import { formatVerificationCodeDisplay } from '../ecmr/verificationCode';
import { CreateCmrModal } from './CreateCmrModal';
import { useLiveEcmrs } from './useLiveEcmrs';
import { DiscrepancyAlert } from './notifications/DiscrepancyAlert';
import { NotificationCenter } from './notifications/NotificationCenter';
import { NotificationToasts } from './notifications/NotificationToasts';
import { useOrderNotifications } from './notifications/useOrderNotifications';
import { EcmrDetailDrawer } from './EcmrDetailDrawer';
import { EcmrFeed } from './EcmrFeed';
import { EcmrFiltersBar } from './EcmrFiltersBar';
import { EcmrKpiCards } from './EcmrKpiCards';
import { EMPTY_FILTERS, filterOrders, type EcmrFilters } from './filterOrders';
import { QrScannerModal } from './QrScannerModal';

export function DispatcherDashboardPage() {
  const { t } = useI18n();
  const { role } = useTenant();
  const { orders, changeStatus, ingestOrders, addOrder, replaceOrders } = useEcmrStore();
  const canSeeFleet = canUseDispatch(role);
  const { status: syncStatus, retry, flashedIds } = useLiveEcmrs(canSeeFleet);
  const [saveError, setSaveError] = useState(false);
  const [filters, setFilters] = useState<EcmrFilters>(EMPTY_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [editorOrder, setEditorOrder] = useState<EcmrOrder | 'new' | null>(null);
  const canDispatch = canUseDispatch(role);
  const notifications = useOrderNotifications(orders);

  const visibleOrders = useMemo(() => filterOrders(orders, filters), [orders, filters]);
  const selectedOrder = orders.find((order) => order.id === selectedId) ?? null;

  const openOrder = useCallback((orderId: string) => {
    setFilters(EMPTY_FILTERS);
    setSelectedId(orderId);
  }, []);

  const openFromAlert = useCallback(
    (orderId: string) => {
      notifications.dismissCritical();
      openOrder(orderId);
    },
    [notifications.dismissCritical, openOrder],
  );

  const handleScanned = useCallback(
    (scan: EcmrQrScan) => {
      setScannerOpen(false);
      if (scan.kind === 'reference') {
        const match = orders.find((order) => order.referenceNumber.toUpperCase() === scan.value.toUpperCase());
        if (!match) {
          setScanMessage(t('dash.scan.notFound', { ref: scan.value }));
          return;
        }
        setScanMessage(null);
        openOrder(match.id);
        return;
      }
      const match = orders.find(
        (order) => order.verificationCode && order.verificationCode.toUpperCase() === scan.value.toUpperCase(),
      );
      if (match) {
        setScanMessage(null);
        openOrder(match.id);
        return;
      }
      setScanMessage(null);
      window.location.hash = `v?c=${encodeURIComponent(formatVerificationCodeDisplay(scan.value))}`;
    },
    [orders, t, openOrder],
  );

  useEffect(() => {
    if (selectedId === null) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedId(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedId]);

  const handleChangeStatus = (status: EcmrStatus) => {
    if (!selectedOrder) return;
    changeStatus(selectedOrder.id, status);
    setSaveError(false);
    void updateEcmrStatus(selectedOrder.id, status).catch(() => setSaveError(true));
  };

  const handleApprove = async () => {
    if (!selectedOrder) return;
    setSaveError(false);
    try {
      const row = await approveEcmr(selectedOrder.id);
      ingestOrders([mergeRowIntoOrder(row, selectedOrder)]);
    } catch {
      setSaveError(true);
    }
  };

  const handleActivate = async () => {
    if (!selectedOrder) return;
    setSaveError(false);
    try {
      const row = await activateEcmr(selectedOrder.id);
      ingestOrders([mergeRowIntoOrder(row, selectedOrder)]);
    } catch {
      setSaveError(true);
    }
  };

  const handleDuplicate = async () => {
    if (!selectedOrder) return;
    setSaveError(false);
    try {
      const row = await duplicateEcmr(selectedOrder.id);
      const merged = mergeRowIntoOrder(row, undefined);
      addOrder(merged);
      setSelectedId(merged.id);
    } catch {
      setSaveError(true);
    }
  };

  return (
    <div className="space-y-6">
      {syncStatus === 'error' && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger-200 bg-danger-50 px-4 py-3 dark:border-danger-700 dark:bg-danger-900/40"
        >
          <p className="text-sm font-medium text-danger-700 dark:text-danger-300">{t('common.connectionError')}</p>
          <button
            type="button"
            onClick={retry}
            className="inline-flex items-center rounded-lg border border-danger-300 bg-white px-3.5 py-2 text-sm font-semibold text-danger-700 transition-colors hover:bg-danger-100 focus:outline-none focus:ring-2 focus:ring-danger-500 focus:ring-offset-2 dark:border-danger-700 dark:bg-slate-900 dark:text-danger-300 dark:hover:bg-slate-800 dark:focus:ring-offset-slate-900"
          >
            {t('dash.sync.retry')}
          </button>
        </div>
      )}
      {saveError && (
        <p role="alert" className="rounded-lg border border-danger-200 bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700 dark:border-danger-700 dark:bg-danger-900/40 dark:text-danger-300">
          {t('dash.sync.saveFailed')}
        </p>
      )}
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <p className="text-sm font-semibold text-ocean-700 dark:text-ocean-300">{t('app.name')}</p>
          <h1 className="text-2xl font-semibold leading-tight sm:text-3xl">{t('dash.title')}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('dash.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-success-200 bg-success-50 px-3 py-1 text-xs font-semibold text-success-700 dark:border-success-700 dark:bg-success-500/10 dark:text-success-500">
            <Radio className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
            {t('dash.live')}
          </span>
          {canDispatch && (
            <button
              type="button"
              onClick={() => setEditorOrder('new')}
              className="inline-flex items-center gap-2 rounded-lg border border-ocean-600 px-3.5 py-2 text-sm font-semibold text-ocean-700 hover:bg-ocean-50 dark:text-ocean-300 dark:hover:bg-ocean-900/20"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t('cmr.form.createTitle')}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setScanMessage(null);
              setScannerOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-ocean-600 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-ocean-700 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
            {t('dash.scan.open')}
          </button>
          <NotificationCenter
            items={notifications.items}
            unreadCount={notifications.unreadCount}
            onMarkAllRead={notifications.markAllRead}
            onOpen={openOrder}
          />
        </div>
      </header>

      <EcmrKpiCards orders={orders} />

      {scanMessage && (
        <p role="alert" className="rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm font-medium text-warning-700 dark:border-warning-700 dark:bg-warning-500/10 dark:text-warning-500">
          {scanMessage}
        </p>
      )}

      <EcmrFiltersBar filters={filters} onChange={setFilters} />

      <p className="text-sm text-slate-600 dark:text-slate-400">{t('dash.count', { n: visibleOrders.length })}</p>

      <EcmrFeed
        orders={visibleOrders}
        loading={syncStatus === 'loading'}
        flashedIds={flashedIds}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onCreateFirst={canDispatch ? () => setEditorOrder('new') : undefined}
      />

      {scannerOpen && <QrScannerModal onDetect={handleScanned} onClose={() => setScannerOpen(false)} />}

      {selectedOrder && (
        <EcmrDetailDrawer
          key={selectedOrder.id}
          order={selectedOrder}
          onClose={() => setSelectedId(null)}
          onChangeStatus={handleChangeStatus}
          onApprove={handleApprove}
          onActivate={handleActivate}
          onEditLegal={() => selectedOrder && setEditorOrder(selectedOrder)}
          onDuplicate={() => void handleDuplicate()}
          canDispatch={canDispatch}
          onOrderUpdate={(order) => ingestOrders([order])}
        />
      )}

      {editorOrder !== null && (
        <CreateCmrModal
          editOrder={editorOrder === 'new' ? null : editorOrder}
          onClose={() => setEditorOrder(null)}
          onSaved={(order, meta) => {
            if (meta?.replacedLocalId) {
              replaceOrders([
                order,
                ...orders.filter((item) => item.id !== meta.replacedLocalId && item.id !== order.id),
              ]);
            } else {
              ingestOrders([order]);
            }
            setSelectedId(order.id);
          }}
        />
      )}

      <NotificationToasts toasts={notifications.toasts} onDismiss={notifications.dismissToast} onOpen={openOrder} />
      <DiscrepancyAlert item={notifications.criticalAlert} onOpen={openFromAlert} onDismiss={notifications.dismissCritical} />
    </div>
  );
}
