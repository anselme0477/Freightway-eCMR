import { useI18n } from '../../i18n/I18nProvider';
import { formatTimestamp } from './format';
import { LegalBadge } from './LegalBadge';
import { ROLE_LABEL_KEY, findSignature, isLegallySigned } from './signatures';
import { STATUS_LABEL_KEY } from './status';
import { SignatureView } from './SignatureView';
import { SIGNATURE_ROLES, type EcmrOrder } from './types';

type CmrDocumentProps = {
  order: EcmrOrder;
};

const labelClass = 'text-[11px] font-semibold uppercase tracking-wide text-slate-600';
const valueClass = 'mt-0.5 break-words text-sm font-medium text-slate-900';
const cellClass = 'border-slate-900 p-3';

export function CmrDocument({ order }: CmrDocumentProps) {
  const { t } = useI18n();
  const legallySigned = isLegallySigned(order);

  return (
    <article className="rounded-xl border-2 border-slate-900 bg-white p-5 text-slate-900 sm:p-6">
      <header className="flex flex-col gap-4 border-b-2 border-slate-900 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-sans text-2xl font-bold tracking-tight text-slate-900">e-CMR</p>
          <p className="text-sm text-slate-700">{t('cmr.title')}</p>
        </div>
        <div className="min-w-0 sm:text-right">
          <p className={labelClass}>{t('cmr.id')}</p>
          <p className="break-all font-mono text-base font-bold text-slate-900">{order.referenceNumber}</p>
          {legallySigned && <div className="mt-2 sm:flex sm:justify-end"><LegalBadge /></div>}
        </div>
      </header>

      <div className="grid grid-cols-1 border-b-2 border-slate-900 sm:grid-cols-2">
        <Cell className={`${cellClass} border-b sm:border-r`} label={t('dash.drawer.truck')} value={order.truckLicensePlate} mono />
        <Cell className={`${cellClass} border-b`} label={t('dash.drawer.trailer')} value={order.trailerLicensePlate || '-'} mono />
        <Cell className={`${cellClass} border-b sm:border-r`} label={t('dash.drawer.driver')} value={order.driverName || t('dash.noDriver')} />
        <Cell className={`${cellClass} border-b`} label={t('dash.drawer.received')} value={formatTimestamp(order.timestamp)} />
        <Cell className={`${cellClass} border-b sm:border-r`} label={t('dash.drawer.cargo')} value={order.cargoDetails || order.legalData.box9NatureOfGoods || '-'} />
        <Cell
          className={`${cellClass} border-b`}
          label={t('cmr.form.box1')}
          value={order.legalData.box1Sender.name || '-'}
        />
        <Cell
          className={`${cellClass} border-b sm:border-r`}
          label={t('cmr.form.box2')}
          value={order.legalData.box2Consignee.name || '-'}
        />
        <Cell
          className={`${cellClass} border-b`}
          label={t('cmr.form.box3')}
          value={order.legalData.box3PlaceOfDelivery || '-'}
        />
        <Cell className={`${cellClass} border-b sm:border-r`} label={t('cmr.approval')} value={order.approvedAt ? formatTimestamp(order.approvedAt) : '-'} />
        <Cell className={`${cellClass} sm:col-span-2`} label={t('driver.form.status')} value={t(STATUS_LABEL_KEY[order.status])} />
      </div>

      <section className="mt-5">
        <p className={labelClass}>{t('cmr.signatures')}</p>
        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {SIGNATURE_ROLES.map((role) => {
            const signature = findSignature(order, role);
            const roleName = t(ROLE_LABEL_KEY[role]);
            return (
              <div key={role} className="flex flex-col rounded-lg border border-slate-400 p-3">
                <p className="text-sm font-bold text-slate-900">{roleName}</p>
                <div className="my-2 flex h-24 items-center justify-center rounded-md bg-white">
                  {signature ? (
                    <SignatureView strokes={signature.strokes} label={roleName} className="h-full w-full" />
                  ) : (
                    <p className="text-xs text-slate-500">{t('cmr.notSigned')}</p>
                  )}
                </div>
                {signature && (
                  <p className="mt-auto border-t border-slate-300 pt-2 font-mono text-[11px] text-slate-700">
                    {t('cmr.signedAt', { time: formatTimestamp(signature.signedAt) })}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-5">
        <p className={labelClass}>{t('dash.drawer.log')}</p>
        <ol className="mt-2 space-y-1.5">
          {order.history.map((entry, index) => (
            <li key={`${entry.at}-${index}`} className="flex flex-col text-xs text-slate-800 sm:flex-row sm:gap-3">
              <time dateTime={entry.at} className="font-mono text-slate-600">
                {formatTimestamp(entry.at)}
              </time>
              <span>{t(STATUS_LABEL_KEY[entry.status])}</span>
            </li>
          ))}
        </ol>
      </section>

      <p className="mt-5 border-t border-slate-300 pt-3 text-xs text-slate-700">
        {legallySigned ? t('cmr.legal') : t('cmr.pending')}
      </p>
    </article>
  );
}

function Cell({ label, value, className, mono = false }: { label: string; value: string; className: string; mono?: boolean }) {
  return (
    <div className={className}>
      <p className={labelClass}>{label}</p>
      <p className={`${valueClass} ${mono ? 'font-mono' : ''}`}>{value}</p>
    </div>
  );
}
