import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { useEcmrStore } from '../ecmr/EcmrStore';
import { isLegallySigned, nextSignatureRole } from '../ecmr/signatures';
import type { EcmrOrder } from '../ecmr/types';
import { CmrDocumentModal } from './CmrDocumentModal';
import { SignOrderFlow } from './SignOrderFlow';
import { useLiveEcmrs } from '../dashboard/useLiveEcmrs';
import { useTenant } from '../../lib/useTenant';
import { useDriverAssignments } from './useDriverAssignments';

function parseSignReference(): string | null {
  const raw = window.location.hash.replace(/^#/, '');
  if (!raw.startsWith('driver/sign')) return null;
  const queryStart = raw.indexOf('?');
  if (queryStart < 0) return null;
  return new URLSearchParams(raw.slice(queryStart + 1)).get('ref');
}

export function SignPage() {
  const { t } = useI18n();
  const { role: membershipRole } = useTenant();
  const isDriverRole = membershipRole === 'driver';
  const { orders } = useEcmrStore();
  useDriverAssignments(isDriverRole);
  const { status: syncStatus, retry } = useLiveEcmrs(!isDriverRole);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const ref = parseSignReference();
    if (!ref) return;
    const match = orders.find((order) => order.referenceNumber.toUpperCase() === ref.trim().toUpperCase());
    if (match) setSelectedId(match.id);
  }, [orders]);

  const selected = orders.find((order) => order.id === selectedId) ?? null;
  const signatureRole = selected ? nextSignatureRole(selected) : null;
  const completed = selected && signatureRole === null ? selected : null;
  const pending = orders.filter((order) => !isLegallySigned(order));

  const close = () => setSelectedId(null);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-2">
        <a
          href="#driver"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ocean-700 hover:underline dark:text-ocean-300"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('common.back')}
        </a>
        <h1 className="text-2xl font-semibold leading-tight sm:text-3xl">{t('sign.title')}</h1>
        <p className="text-base text-slate-600 dark:text-slate-400">{t('sign.subtitle')}</p>
      </header>

      {syncStatus === 'error' && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger-200 bg-danger-50 px-4 py-3 dark:border-danger-700 dark:bg-danger-900/40">
          <p className="text-sm font-medium text-danger-700 dark:text-danger-300">{t('common.connectionError')}</p>
          <button
            type="button"
            onClick={retry}
            className="rounded-lg border border-danger-300 bg-white px-3.5 py-2 text-sm font-semibold text-danger-700 transition-colors hover:bg-danger-100 focus:outline-none focus:ring-2 focus:ring-danger-500 dark:border-danger-700 dark:bg-slate-900 dark:text-danger-300 dark:hover:bg-slate-800"
          >
            {t('common.retry')}
          </button>
        </div>
      )}

      {syncStatus === 'loading' && (
        <p role="status" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          {t('common.loading')}
        </p>
      )}

      {syncStatus !== 'loading' && selected && signatureRole && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={close}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-ocean-700 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:text-slate-300 dark:hover:text-ocean-300"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t('sign.back')}
          </button>
          <SignOrderFlow key={`${selected.id}-${signatureRole}`} order={selected} role={signatureRole} />
        </div>
      )}

      {syncStatus !== 'loading' && !selected && <PendingList orders={pending} onSelect={setSelectedId} />}

      {completed && <CmrDocumentModal order={completed} onClose={close} />}
    </div>
  );
}

function PendingList({ orders, onSelect }: { orders: EcmrOrder[]; onSelect: (id: string) => void }) {
  const { t } = useI18n();

  if (orders.length === 0) {
    return (
      <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        {t('sign.empty')}
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {orders.map((order) => (
        <li key={order.id} className="animate-fade-in">
          <button
            type="button"
            onClick={() => onSelect(order.id)}
            className="flex w-full items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-px hover:border-ocean-400 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-ocean-500"
          >
            <span className="min-w-0 space-y-1">
              <span className="block font-mono text-sm font-semibold text-slate-900 dark:text-white">{order.referenceNumber}</span>
              <span className="block font-mono text-sm text-slate-700 dark:text-slate-300">{order.truckLicensePlate}</span>
              <span className="block truncate text-sm text-slate-600 dark:text-slate-400">
                {order.driverName || t('dash.noDriver')}
              </span>
            </span>
            <span className="flex flex-shrink-0 items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
              {t('sign.progress', { n: String(order.signatures.length) })}
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
