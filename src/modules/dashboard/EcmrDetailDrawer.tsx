import { useEffect, useState } from 'react';
import { listTenantMembers } from '../../lib/teamRemote';
import { Check, Download, ShieldCheck, X } from 'lucide-react';
import { useI18n, type TranslationKey } from '../../i18n/I18nProvider';
import { formatTimestamp } from '../ecmr/format';
import { downloadEcmrPdf } from '../ecmr/ecmrPdf';
import {
  applySealResultToOrder,
  isReadyToSeal,
  isRoadsideWindowActive,
  sealEcmrForRoadside,
} from '../ecmr/ecmrSeal';
import { EcmrStatusBadge } from '../ecmr/EcmrStatusBadge';
import { LegalBadge } from '../ecmr/LegalBadge';
import { isLegallySigned } from '../ecmr/signatures';
import { STATUS_LABEL_KEY } from '../ecmr/status';
import { ECMR_STATUSES, type EcmrHistorySource, type EcmrOrder, type EcmrStatus } from '../ecmr/types';
import { EcmrSignaturesPanel } from './EcmrSignaturesPanel';
import { EcmrLocationMap } from './EcmrLocationMap';
import { EcmrFieldNotes } from './EcmrFieldNotes';
import { TruckNavLauncher } from '../driver/TruckNavLauncher';
import { EcmrAuditTrail } from './EcmrAuditTrail';
import { PublicTrackLink } from './PublicTrackLink';
import { StagingDocumentImage } from './StagingDocumentImage';
import { EcmrFreightPanel } from './EcmrFreightPanel';
import { EcmrCalendarLinks } from './EcmrCalendarLinks';
import { EcmrDriverAssign } from './EcmrDriverAssign';
import { EcmrSealDialog } from './EcmrSealDialog';
import { isRemoteEcmrId } from '../ecmr/ecmrRemote';
import { needsPdfByteHashReexport } from '../ecmr/pdfExportLegacy';
import { formatVerificationCodeDisplay } from '../ecmr/verificationCode';

type EcmrDetailDrawerProps = {
  order: EcmrOrder;
  onClose: () => void;
  onChangeStatus: (status: EcmrStatus) => void;
  onApprove: () => void;
  onActivate: () => void;
  onEditLegal: () => void;
  onDuplicate: () => void;
  canDispatch: boolean;
  onOrderUpdate?: (order: EcmrOrder) => void;
};

type LogEntry = { at: string; text: string };


const SOURCE_LABEL_KEY: Record<EcmrHistorySource, TranslationKey> = {
  driver: 'dash.source.driver',
  dispatcher: 'dash.source.dispatcher',
};

const sectionTitleClass = 'text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400';
const selectClass =
  'mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';

export function EcmrDetailDrawer({
  order,
  onClose,
  onChangeStatus,
  onApprove,
  onActivate,
  onEditLegal,
  onDuplicate,
  canDispatch,
  onOrderUpdate,
}: EcmrDetailDrawerProps) {
  const { t } = useI18n();
  const [draftStatus, setDraftStatus] = useState<EcmrStatus>(order.status);
  const [sealDialog, setSealDialog] = useState<'manual' | 'reexport' | null>(null);
  const [extendRoadside, setExtendRoadside] = useState(false);
  const [sealBusy, setSealBusy] = useState(false);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [creatorEmail, setCreatorEmail] = useState<string | null>(null);
  const documentUrl = order.documentUrls[0] ?? null;
  const remote = isRemoteEcmrId(order.id);

  useEffect(() => {
    if (!remote || !order.createdByUserId) {
      setCreatorEmail(null);
      return;
    }
    void listTenantMembers()
      .then((members) => {
        const hit = members.find((m) => m.userId === order.createdByUserId);
        setCreatorEmail(hit?.email ?? null);
      })
      .catch(() => setCreatorEmail(null));
  }, [order.createdByUserId, remote]);
  const readyToSeal = isReadyToSeal(order);
  const roadsideActive = isRoadsideWindowActive(order);

  const pushOrder = (next: EcmrOrder) => {
    onOrderUpdate?.(next);
  };

  const runSeal = async (opts: { sealExportHash?: string; resetRoadside?: boolean }) => {
    if (!remote) return;
    setSealBusy(true);
    try {
      const result = await sealEcmrForRoadside(order.id, opts);
      pushOrder(applySealResultToOrder(order, result));
    } finally {
      setSealBusy(false);
    }
  };

  const runDownload = async (opts: { sealAfter?: boolean; resetRoadside?: boolean; updateSealHashOnly?: boolean }) => {
    setDownloadBusy(true);
    try {
      const exportHash = await downloadEcmrPdf(order);
      const exportHashAt = new Date().toISOString();
      if (remote) {
        pushOrder({ ...order, exportHashAt });
      }
      if (remote && opts.sealAfter) {
        await runSeal({ sealExportHash: exportHash, resetRoadside: opts.resetRoadside ?? false });
      } else if (remote && opts.updateSealHashOnly) {
        await runSeal({ sealExportHash: exportHash, resetRoadside: opts.resetRoadside ?? false });
      }
    } finally {
      setDownloadBusy(false);
    }
  };

  const showLegacyPdfBanner = remote && canDispatch && needsPdfByteHashReexport(order.exportHashAt);

  const handleDownloadClick = () => {
    if (!remote) {
      void runDownload({});
      return;
    }
    if (order.sealedAt) {
      setExtendRoadside(false);
      setSealDialog('reexport');
      return;
    }
    if (readyToSeal) {
      void runDownload({ sealAfter: true });
      return;
    }
    void runDownload({});
  };

  const log: LogEntry[] = [
    ...order.history.map((entry, index) => ({
      at: entry.at,
      text:
        index === 0
          ? t('dash.log.created', { status: t(STATUS_LABEL_KEY[entry.status]) })
          : t('dash.log.statusChanged', { status: t(STATUS_LABEL_KEY[entry.status]) }),
      source: entry.source,
    })),
    ...(order.approvedAt
      ? [{ at: order.approvedAt, text: t('dash.log.approved'), source: 'dispatcher' as const }]
      : []),
  ]
    .sort((a, b) => a.at.localeCompare(b.at))
    .map(({ at, text, source }) => ({ at, text: `${text} · ${t(SOURCE_LABEL_KEY[source])}` }));

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        aria-label={t('common.close')}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-[1px] transition-opacity"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t('dash.drawer.title')}
        className="animate-slide-in-right absolute inset-y-0 right-0 flex w-full max-w-md flex-col overflow-y-auto bg-white shadow-2xl dark:bg-slate-900"
      >
        <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="min-w-0">
            <p className={sectionTitleClass}>{t('dash.drawer.title')}</p>
            <p className="truncate font-mono text-base font-semibold text-slate-900 dark:text-white">{order.referenceNumber}</p>
            {remote && order.createdByUserId && (
              <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                {t('dash.drawer.createdBy')}: {creatorEmail ?? t('dash.drawer.createdByUnknown')}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md border border-slate-300 text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="space-y-6 p-5">
          <section className="space-y-3">
            <p className={sectionTitleClass}>{t('dash.drawer.document')}</p>
            {documentUrl ? (
              <StagingDocumentImage
                documentUrl={documentUrl}
                alt={t('dash.drawer.documentAlt', { ref: order.referenceNumber })}
                className="h-56 w-full rounded-xl border border-slate-200 object-cover dark:border-slate-700"
              />
            ) : (
              <p className="flex h-32 items-center justify-center rounded-xl border border-dashed border-slate-300 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                {t('dash.drawer.noDocument')}
              </p>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <EcmrStatusBadge status={order.status} />
              {order.approvedAt && (
                <span className="inline-flex items-center gap-1 rounded-full bg-success-100 px-2.5 py-1 text-xs font-semibold text-success-700 dark:bg-success-500/20 dark:text-success-500">
                  <Check className="h-3 w-3" aria-hidden="true" />
                  {t('dash.approved')}
                </span>
              )}
              {isLegallySigned(order) && <LegalBadge />}
              {remote && order.sealedAt && (
                <span
                  className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                    roadsideActive
                      ? 'bg-ocean-100 text-ocean-800 dark:bg-ocean-500/20 dark:text-ocean-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {roadsideActive && order.roadsideVisibleUntil
                    ? t('dash.seal.chipActive', { time: formatTimestamp(order.roadsideVisibleUntil) })
                    : t('dash.seal.chipExpired')}
                </span>
              )}
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <DetailItem label={t('dash.drawer.truck')} value={order.truckLicensePlate} mono />
              <DetailItem label={t('dash.drawer.trailer')} value={order.trailerLicensePlate || '-'} mono />
              <DetailItem label={t('dash.drawer.driver')} value={order.driverName || t('dash.noDriver')} />
              <DetailItem
                label={t('dash.drawer.officialNumber')}
                value={order.officialCmrNumber ?? t('dash.drawer.notIssued')}
                mono
              />
              <DetailItem label={t('dash.drawer.received')} value={formatTimestamp(order.timestamp)} />
              <div className="col-span-2">
                <DetailItem label={t('dash.drawer.cargo')} value={order.cargoDetails || '-'} />
              </div>
            </dl>
            {showLegacyPdfBanner && (
              <div
                role="status"
                className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
              >
                <p className="font-semibold">{t('dash.drawer.legacyPdfBanner')}</p>
                <p className="mt-1 opacity-90">{t('dash.drawer.legacyPdfBannerAction')}</p>
              </div>
            )}
            <button
              type="button"
              disabled={downloadBusy || sealBusy}
              onClick={handleDownloadClick}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:ring-offset-2 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus:ring-offset-slate-900"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {downloadBusy ? t('common.loading') : t('dash.drawer.downloadPdf')}
            </button>
            {canDispatch && remote && !order.sealedAt && !readyToSeal && (
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('dash.seal.hintNotReady')}</p>
            )}
            {canDispatch && remote && (
              <button
                type="button"
                disabled={sealBusy || downloadBusy || order.sealedAt !== null}
                onClick={() => setSealDialog('manual')}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ocean-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:disabled:bg-slate-800"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                {t('dash.seal.button')}
              </button>
            )}
            {order.sealedAt && (
              <p className="text-xs text-slate-500">{t('dash.seal.sealedAt', { time: formatTimestamp(order.sealedAt) })}</p>
            )}
            {order.verificationCode && (
              <p className="font-mono text-xs text-slate-600 dark:text-slate-400">
                {t('dash.seal.verificationCode')}: {formatVerificationCodeDisplay(order.verificationCode)}
              </p>
            )}
            <PublicTrackLink referenceNumber={order.referenceNumber} />
            {canDispatch && isRemoteEcmrId(order.id) && (
              <section className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <EcmrDriverAssign ecmrId={order.id} />
              </section>
            )}
            {canDispatch && <EcmrFreightPanel order={order} />}
            {canDispatch && <EcmrCalendarLinks order={order} />}
          </section>

          <section
            id="gps-audit-trail"
            className="space-y-3 rounded-xl border-2 border-ocean-200 bg-ocean-50/80 p-4 dark:border-ocean-800 dark:bg-ocean-950/40"
          >
            <p className="text-sm font-semibold uppercase tracking-wide text-ocean-800 dark:text-ocean-300">
              {t('cmr.audit.title')}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">{t('cmr.audit.hint')}</p>
            <EcmrAuditTrail referenceNumber={order.referenceNumber} />
          </section>

          <EcmrSignaturesPanel order={order} />

          <section className="space-y-3">
            <p className={sectionTitleClass}>{t('map.title')}</p>
            <EcmrLocationMap location={order.locationStamp} />
            <TruckNavLauncher
              destination={order.locationStamp}
              label={t('nav.destination.label', { ref: order.referenceNumber })}
            />
          </section>

          <section className="space-y-3">
            <p className={sectionTitleClass}>{t('dash.notes.title')}</p>
            <EcmrFieldNotes notes={order.fieldNotes} />
          </section>

          {canDispatch && order.immutableAt === null && (
            <section className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onEditLegal}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
              >
                {t('cmr.form.editLegal')}
              </button>
              <button
                type="button"
                onClick={onDuplicate}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
              >
                {t('cmr.form.duplicate')}
              </button>
            </section>
          )}

          <section className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <p className={sectionTitleClass}>{t('dash.drawer.actions')}</p>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t('dash.drawer.changeStatus')}
              <select className={selectClass} value={draftStatus} onChange={(event) => setDraftStatus(event.target.value as EcmrStatus)}>
                {ECMR_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {t(STATUS_LABEL_KEY[status])}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={draftStatus === order.status || order.immutableAt !== null}
              onClick={() => onChangeStatus(draftStatus)}
              className="w-full rounded-lg bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ocean-700 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:focus:ring-offset-slate-900 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
            >
              {t('dash.drawer.updateStatus')}
            </button>
            <button
              type="button"
              disabled={order.officialCmrNumber !== null || order.immutableAt !== null}
              onClick={onActivate}
              className="w-full rounded-lg border border-ocean-600 px-4 py-2.5 text-sm font-semibold text-ocean-700 transition-colors hover:bg-ocean-50 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 dark:text-ocean-300 dark:hover:bg-ocean-900/20 dark:focus:ring-offset-slate-900"
            >
              {order.officialCmrNumber ? t('dash.drawer.activated', { number: order.officialCmrNumber }) : t('dash.drawer.activate')}
            </button>
            <button
              type="button"
              disabled={order.approvedAt !== null || order.immutableAt !== null}
              onClick={onApprove}
              className="w-full rounded-lg border border-success-600 px-4 py-2.5 text-sm font-semibold text-success-700 transition-colors hover:bg-success-50 focus:outline-none focus:ring-2 focus:ring-success-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 dark:text-success-500 dark:hover:bg-success-500/10 dark:focus:ring-offset-slate-900 dark:disabled:border-slate-700 dark:disabled:text-slate-500"
            >
              {order.approvedAt ? t('dash.drawer.approvedAt', { time: formatTimestamp(order.approvedAt) }) : t('dash.drawer.approve')}
            </button>
          </section>

          <section className="space-y-3">
            <p className={sectionTitleClass}>{t('dash.drawer.log')}</p>
            <ol className="space-y-4 border-l-2 border-slate-200 pl-5 dark:border-slate-700">
              {log.map((entry, index) => (
                <li key={`${entry.at}-${index}`} className="relative">
                  <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-ocean-600 dark:border-slate-900" aria-hidden="true" />
                  <time dateTime={entry.at} className="block font-mono text-xs text-slate-500 dark:text-slate-400">
                    {formatTimestamp(entry.at)}
                  </time>
                  <p className="text-sm text-slate-800 dark:text-slate-200">{entry.text}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </aside>

      {sealDialog === 'manual' && (
        <EcmrSealDialog
          title={t('dash.seal.confirmTitle')}
          confirmLabel={t('dash.seal.button')}
          busy={sealBusy}
          onClose={() => setSealDialog(null)}
          onConfirm={() => {
            void (async () => {
              await runSeal({});
              setSealDialog(null);
            })();
          }}
        >
          <p>{t('dash.seal.confirmBody')}</p>
          {!readyToSeal && (
            <p className="mt-2 text-amber-800 dark:text-amber-300">{t('dash.seal.hintNotReady')}</p>
          )}
        </EcmrSealDialog>
      )}

      {sealDialog === 'reexport' && order.sealedAt && (
        <EcmrSealDialog
          title={t('dash.seal.reexportTitle')}
          confirmLabel={t('dash.seal.updateHash')}
          busy={downloadBusy || sealBusy}
          onClose={() => setSealDialog(null)}
          onConfirm={() => {
            void (async () => {
              await runDownload({ updateSealHashOnly: true, resetRoadside: extendRoadside });
              setSealDialog(null);
            })();
          }}
        >
          <p>{t('dash.seal.reexportBody', { time: formatTimestamp(order.sealedAt) })}</p>
          <label className="mt-3 flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-1"
              checked={extendRoadside}
              onChange={(e) => setExtendRoadside(e.target.checked)}
            />
            <span>{t('dash.seal.extendRoadside')}</span>
          </label>
        </EcmrSealDialog>
      )}
    </div>
  );
}

function DetailItem({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className={`mt-0.5 break-words text-slate-900 dark:text-slate-100 ${mono ? 'font-mono' : ''}`}>{value}</dd>
    </div>
  );
}
