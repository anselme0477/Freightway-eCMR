import { useI18n } from '../../i18n/I18nProvider';
import { formatTimestamp } from '../ecmr/format';
import { ROLE_LABEL_KEY, findSignature } from '../ecmr/signatures';
import { SignatureView } from '../ecmr/SignatureView';
import { SIGNATURE_ROLES, type EcmrOrder } from '../ecmr/types';

type EcmrSignaturesPanelProps = {
  order: EcmrOrder;
};

const sectionTitleClass = 'text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400';

export function EcmrSignaturesPanel({ order }: EcmrSignaturesPanelProps) {
  const { t } = useI18n();

  return (
    <section className="space-y-3">
      <p className={sectionTitleClass}>{t('cmr.signatures')}</p>
      <ul className="space-y-3">
        {SIGNATURE_ROLES.map((role) => {
          const signature = findSignature(order, role);
          const roleName = t(ROLE_LABEL_KEY[role]);
          return (
            <li key={role} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{roleName}</p>
                {signature && (
                  <time dateTime={signature.signedAt} className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    {formatTimestamp(signature.signedAt)}
                  </time>
                )}
              </div>
              <div className="mt-2 flex h-20 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white dark:border-slate-600">
                {signature ? (
                  <SignatureView strokes={signature.strokes} label={roleName} className="h-full w-full p-2" />
                ) : (
                  <p className="text-xs text-slate-500">{t('cmr.notSigned')}</p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
