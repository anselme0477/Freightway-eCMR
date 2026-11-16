import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { renderEcmrQr } from './ecmrQr';

type EcmrQrCodeProps = {
  referenceNumber: string;
};

type QrResult = { status: 'ready'; src: string } | { status: 'failed' };

export function EcmrQrCode({ referenceNumber }: EcmrQrCodeProps) {
  const { t } = useI18n();
  const [result, setResult] = useState<QrResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    renderEcmrQr(referenceNumber)
      .then((src) => {
        if (!cancelled) setResult({ status: 'ready', src });
      })
      .catch(() => {
        if (!cancelled) setResult({ status: 'failed' });
      });
    return () => {
      cancelled = true;
    };
  }, [referenceNumber]);

  return (
    <section className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-center dark:border-slate-700 dark:bg-slate-900 sm:flex-row sm:text-left">
      <div className="flex h-[136px] w-[136px] flex-shrink-0 items-center justify-center rounded-lg bg-white">
        {result?.status === 'ready' && (
          <img src={result.src} alt={t('cmr.qr.label')} className="h-[120px] w-[120px]" />
        )}
        {result?.status === 'failed' && <p className="px-2 text-xs text-slate-500">{t('cmr.qr.unavailable')}</p>}
      </div>
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('cmr.qr.label')}</p>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('cmr.qr.hint')}</p>
      </div>
    </section>
  );
}
