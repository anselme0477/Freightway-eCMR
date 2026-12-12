import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { formatTimestamp } from '../ecmr/format';
import { fetchEcmrAuditTrail, type AuditEvent, type EcmrAuditLogRow } from '../ecmr/ecmrAudit';

type EcmrAuditTrailProps = {
  referenceNumber: string;
};

const EVENT_KEY: Partial<
  Record<AuditEvent, 'cmr.audit.submission' | 'cmr.audit.arrivedLoading' | 'cmr.audit.arrivedUnloading' | 'cmr.audit.signature' | 'cmr.audit.created' | 'cmr.audit.sealed' | 'cmr.audit.assigned' | 'cmr.audit.statusChanged'>
> = {
  submission: 'cmr.audit.submission',
  arrived_loading: 'cmr.audit.arrivedLoading',
  arrived_unloading: 'cmr.audit.arrivedUnloading',
  signature: 'cmr.audit.signature',
  created: 'cmr.audit.created',
  sealed: 'cmr.audit.sealed',
  assigned: 'cmr.audit.assigned',
  status_changed: 'cmr.audit.statusChanged',
};

export function EcmrAuditTrail({ referenceNumber }: EcmrAuditTrailProps) {
  const { t } = useI18n();
  const [rows, setRows] = useState<EcmrAuditLogRow[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    setRows(null);
    setError(false);
    void fetchEcmrAuditTrail(referenceNumber)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [referenceNumber]);

  if (error) {
    return <p className="text-sm text-red-600">{t('cmr.audit.loadFailed')}</p>;
  }

  if (rows === null) {
    return <p className="text-sm text-slate-500">{t('common.loading')}</p>;
  }

  if (rows.length === 0) {
    return <p className="text-sm text-slate-500">{t('cmr.audit.empty')}</p>;
  }

  return (
    <ul className="space-y-3 text-sm">
      {rows.map((row) => (
        <li key={row.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
          <p className="font-semibold text-slate-900 dark:text-white">
            {EVENT_KEY[row.event] ? t(EVENT_KEY[row.event]!) : row.event}
          </p>
          <p className="text-slate-600 dark:text-slate-400">{formatTimestamp(row.capturedAt)}</p>
          {row.latitude !== null && row.longitude !== null && (
            <p className="font-mono text-xs text-slate-500">
              {row.latitude.toFixed(5)}, {row.longitude.toFixed(5)}
              {row.accuracyM !== null ? ` (±${Math.round(row.accuracyM)} m)` : ''}
            </p>
          )}
          {row.clientIp && (
            <p className="text-xs text-slate-500">
              {t('cmr.audit.ip')}: {row.clientIp}
            </p>
          )}
          {row.chainHash && (
            <p className="mt-1 break-all font-mono text-[10px] text-slate-500" title={row.payloadHash ?? undefined}>
              {t('cmr.audit.chain')}: {row.chainHash.slice(0, 24)}…
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}