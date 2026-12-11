import { type FormEvent, useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { formatTimestamp } from '../ecmr/format';
import { isEcmrStatus } from '../ecmr/types';
import { STATUS_LABEL_KEY } from '../ecmr/status';
import { formatVerificationCodeDisplay, isVerificationCode26 } from '../ecmr/verificationCode';
import {
  fetchPublicTrack,
  fetchPublicTrackByCode,
  PublicRateLimitedError,
  type PublicTrackResult,
} from './publicEcmr';

type TrackPageProps = {
  initialRef?: string;
  initialCode?: string;
};

function verifyHref(ref: string, lang?: string): string {
  const params = new URLSearchParams({ ref });
  if (lang) params.set('lang', lang);
  return `#verify?${params.toString()}`;
}

export function TrackPage({ initialRef = '', initialCode = '' }: TrackPageProps) {
  const { t, lang } = useI18n();
  const seed = initialCode.trim() || initialRef.trim();
  const [lookup, setLookup] = useState(initialCode.trim() ? formatVerificationCodeDisplay(initialCode) : initialRef);
  const [result, setResult] = useState<PublicTrackResult | null | 'loading' | 'missing'>(seed ? 'loading' : null);
  const [error, setError] = useState(false);
  const [rateLimited, setRateLimited] = useState(false);

  const load = async (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setResult('loading');
    setError(false);
    setRateLimited(false);
    try {
      const data = isVerificationCode26(trimmed)
        ? await fetchPublicTrackByCode(trimmed)
        : await fetchPublicTrack(trimmed);
      setResult(data ?? 'missing');
    } catch (err) {
      if (err instanceof PublicRateLimitedError) {
        setRateLimited(true);
        setResult(null);
        return;
      }
      setError(true);
      setResult(null);
    }
  };

  useEffect(() => {
    if (initialCode.trim()) void load(initialCode);
    else if (initialRef.trim()) void load(initialRef);
  }, [initialRef, initialCode]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = lookup.trim();
    if (!trimmed) return;
    if (isVerificationCode26(trimmed)) {
      const display = formatVerificationCodeDisplay(trimmed);
      window.location.hash = `v?c=${encodeURIComponent(display)}${lang ? `&lang=${lang}` : ''}`;
    } else {
      window.location.hash = `track?ref=${encodeURIComponent(trimmed)}${lang ? `&lang=${lang}` : ''}`;
    }
    void load(trimmed);
  };

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-600 dark:text-slate-400">{t('public.track.subtitle')}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400">{t('public.track.codeHint')}</p>
      <form className="space-y-3" onSubmit={onSubmit}>
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          {t('public.track.lookupLabel')}
          <input
            required
            value={lookup}
            onChange={(e) => setLookup(e.target.value)}
            placeholder={t('public.track.lookupPlaceholder')}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-sm dark:border-slate-600 dark:bg-slate-900"
          />
        </label>
        <button type="submit" className="w-full rounded-lg bg-ocean-600 py-2.5 text-sm font-semibold text-white hover:bg-ocean-700">
          {t('public.track.submit')}
        </button>
      </form>

      {rateLimited && <p className="text-sm text-amber-800 dark:text-amber-300">{t('public.track.rateLimited')}</p>}
      {error && <p className="text-sm text-red-600">{t('public.track.error')}</p>}
      {result === 'loading' && <p className="text-sm text-slate-500">{t('common.loading')}</p>}
      {result === 'missing' && <p className="text-sm text-amber-700 dark:text-amber-400">{t('public.track.notFound')}</p>}

      {result && result !== 'loading' && result !== 'missing' && result.mode === 'sealed_expired' && (
        <article className="space-y-4 rounded-xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-800 dark:bg-amber-950/40">
          <div>
            <p className="text-xs font-semibold uppercase text-amber-800 dark:text-amber-300">{t('public.track.sealedExpiredTitle')}</p>
            <p className="font-mono text-lg font-semibold text-slate-900 dark:text-white">{result.referenceNumber}</p>
            {result.officialCmrNumber && (
              <p className="mt-1 font-mono text-sm text-ocean-700 dark:text-ocean-300">
                {t('public.track.official')}: {result.officialCmrNumber}
              </p>
            )}
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-300">
            {t('public.track.sealedExpiredBody', { time: formatTimestamp(result.sealedAt) })}
          </p>
          {result.exportHashPrefix && (
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {t('public.track.hashHint', { prefix: result.exportHashPrefix })}
            </p>
          )}
          <a
            href={verifyHref(result.referenceNumber, lang)}
            className="inline-flex w-full items-center justify-center rounded-lg bg-ocean-600 py-2.5 text-sm font-semibold text-white hover:bg-ocean-700"
          >
            {t('public.verify.open')}
          </a>
        </article>
      )}

      {result && result !== 'loading' && result !== 'missing' && result.mode === 'live' && (
        <article className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
          <div>
            <p className="text-xs font-semibold uppercase text-slate-500">{t('public.track.reference')}</p>
            <p className="font-mono text-lg font-semibold">{result.referenceNumber}</p>
            {result.officialCmrNumber && (
              <p className="mt-1 font-mono text-sm text-ocean-700 dark:text-ocean-300">
                {t('public.track.official')}: {result.officialCmrNumber}
              </p>
            )}
          </div>
          {result.roadsideVisibleUntil && (
            <p className="rounded-lg bg-ocean-50 px-3 py-2 text-sm text-ocean-900 dark:bg-ocean-950/50 dark:text-ocean-200">
              {t('public.track.roadsideUntil', { time: formatTimestamp(result.roadsideVisibleUntil) })}
            </p>
          )}
          <dl className="grid grid-cols-1 gap-3 text-sm">
            <div>
              <dt className="text-slate-500">{t('driver.form.status')}</dt>
              <dd className="font-semibold">
                {isEcmrStatus(result.status) ? t(STATUS_LABEL_KEY[result.status]) : result.status}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">{t('dash.drawer.truck')}</dt>
              <dd className="font-mono">{result.truckLicensePlate}</dd>
            </div>
            {result.placeOfDelivery && (
              <div>
                <dt className="text-slate-500">{t('cmr.form.box3')}</dt>
                <dd>{result.placeOfDelivery}</dd>
              </div>
            )}
            <div>
              <dt className="text-slate-500">{t('public.track.signatures')}</dt>
              <dd>
                {t('public.track.signatureFlags', {
                  shipper: result.hasShipperSignature ? '✓' : '—',
                  carrier: result.hasCarrierSignature ? '✓' : '—',
                  consignee: result.hasConsigneeSignature ? '✓' : '—',
                })}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">{t('public.track.updated')}</dt>
              <dd>{formatTimestamp(result.updatedAt ?? result.createdAt)}</dd>
            </div>
          </dl>
          {result.exportHashPrefix && (
            <p className="text-xs text-slate-500">
              {t('public.track.hashHint', { prefix: result.exportHashPrefix })}{' '}
              <a href={verifyHref(result.referenceNumber, lang)} className="text-ocean-600 underline">
                {t('public.verify.open')}
              </a>
            </p>
          )}
        </article>
      )}
    </div>
  );
}