import { type FormEvent, useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { formatTimestamp } from '../ecmr/format';
import { fetchPublicVerify, type PublicVerifyResult } from './publicEcmr';

type VerifyPageProps = {
  initialRef?: string;
  initialHash?: string;
};

export function VerifyPage({ initialRef = '', initialHash = '' }: VerifyPageProps) {
  const { t, lang } = useI18n();
  const [lookup, setLookup] = useState(initialRef);
  const [exportHash, setExportHash] = useState(initialHash);
  const [result, setResult] = useState<PublicVerifyResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const runVerify = async (ref: string, hash: string) => {
    if (ref.trim().length < 2 || hash.trim().length < 64) return;
    setBusy(true);
    setError(false);
    setResult(null);
    try {
      const data = await fetchPublicVerify(ref, hash);
      setResult(data);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (initialRef.trim() && initialHash.trim().length >= 64) {
      void runVerify(initialRef, initialHash);
    }
  }, [initialRef, initialHash]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const ref = lookup.trim();
    const hash = exportHash.trim();
    const params = new URLSearchParams({ ref, hash });
    if (lang) params.set('lang', lang);
    window.location.hash = `verify?${params.toString()}`;
    void runVerify(ref, hash);
  };

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-600 dark:text-slate-400">{t('public.verify.subtitle')}</p>
      <form className="space-y-3" onSubmit={onSubmit}>
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          {t('public.track.lookupLabel')}
          <input
            required
            value={lookup}
            onChange={(e) => setLookup(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-600 dark:bg-slate-900"
          />
        </label>
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          {t('public.verify.hashLabel')}
          <textarea
            required
            rows={3}
            value={exportHash}
            onChange={(e) => setExportHash(e.target.value)}
            placeholder={t('public.verify.hashPlaceholder')}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs dark:border-slate-600 dark:bg-slate-900"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-ocean-600 py-2.5 text-sm font-semibold text-white hover:bg-ocean-700 disabled:opacity-60"
        >
          {busy ? t('common.loading') : t('public.verify.submit')}
        </button>
      </form>

      {error && <p className="text-sm text-red-600">{t('public.verify.error')}</p>}

      {result && !result.found && <p className="text-sm text-amber-700">{t('public.track.notFound')}</p>}

      {result?.found && (
        <div
          role="status"
          className={`rounded-xl border p-5 ${
            result.valid
              ? 'border-success-300 bg-success-50 text-success-900 dark:border-success-700 dark:bg-success-900/30 dark:text-success-200'
              : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-900/30'
          }`}
        >
          <p className="text-lg font-bold">{result.valid ? t('public.verify.valid') : t('public.verify.invalid')}</p>
          {result.referenceNumber && (
            <p className="mt-2 font-mono text-sm">
              {result.referenceNumber}
              {result.officialCmrNumber ? ` · ${result.officialCmrNumber}` : ''}
            </p>
          )}
          {result.exportHashAt && result.valid && (
            <p className="mt-2 text-sm">{t('public.verify.recordedAt', { time: formatTimestamp(result.exportHashAt) })}</p>
          )}
          {result.found && !result.hasExportHash && (
            <p className="mt-2 text-sm">{t('public.verify.noHashOnFile')}</p>
          )}
        </div>
      )}
    </div>
  );
}