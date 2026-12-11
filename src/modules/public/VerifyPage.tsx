import { type DragEvent, type FormEvent, useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { normalizeExportHashHex, sha256HexFromPdfFile } from '../ecmr/ecmrDocumentHash';
import { formatTimestamp } from '../ecmr/format';
import { fetchPublicVerify, PublicRateLimitedError, type PublicVerifyResult } from './publicEcmr';

type VerifyPageProps = {
  initialRef?: string;
  initialHash?: string;
};

function isValidExportHash(hex: string): boolean {
  return /^[0-9a-f]{64}$/.test(hex);
}

export function VerifyPage({ initialRef = '', initialHash = '' }: VerifyPageProps) {
  const { t, lang } = useI18n();
  const [lookup, setLookup] = useState(initialRef);
  const [exportHash, setExportHash] = useState(initialHash);
  const [result, setResult] = useState<PublicVerifyResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [dropBusy, setDropBusy] = useState(false);
  const [error, setError] = useState(false);
  const [dropError, setDropError] = useState(false);
  const [rateLimited, setRateLimited] = useState(false);
  const [droppedName, setDroppedName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const runVerify = async (ref: string, hash: string) => {
    const normalized = normalizeExportHashHex(hash);
    if (ref.trim().length < 2 || !isValidExportHash(normalized)) return;
    setBusy(true);
    setError(false);
    setRateLimited(false);
    setResult(null);
    try {
      const data = await fetchPublicVerify(ref, normalized);
      setResult(data);
    } catch (err) {
      if (err instanceof PublicRateLimitedError) {
        setRateLimited(true);
      } else {
        setError(true);
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const normalized = normalizeExportHashHex(initialHash);
    if (initialRef.trim() && isValidExportHash(normalized)) {
      void runVerify(initialRef, normalized);
    }
  }, [initialRef, initialHash]);

  const ingestPdfFile = async (file: File | undefined) => {
    if (!file) return;
    setDropBusy(true);
    setDropError(false);
    try {
      const hex = await sha256HexFromPdfFile(file);
      setExportHash(hex);
      setDroppedName(file.name);
      if (lookup.trim().length >= 2) {
        await runVerify(lookup, hex);
      }
    } catch {
      setDropError(true);
    } finally {
      setDropBusy(false);
    }
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    void ingestPdfFile(file);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const ref = lookup.trim();
    const hash = normalizeExportHashHex(exportHash);
    if (!isValidExportHash(hash)) return;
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

        <div>
          <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">{t('public.verify.dropLabel')}</span>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            onChange={(e) => void ingestPdfFile(e.target.files?.[0])}
          />
          <button
            type="button"
            disabled={dropBusy}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={onDrop}
            className="mt-1 flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-600 hover:border-ocean-400 hover:bg-ocean-50/50 dark:border-slate-600 dark:bg-slate-900/50 dark:text-slate-400 dark:hover:border-ocean-500"
          >
            {dropBusy ? t('public.verify.dropBusy') : t('public.verify.dropHint')}
            {droppedName && !dropBusy && (
              <span className="mt-2 font-mono text-xs text-slate-500 dark:text-slate-400">{droppedName}</span>
            )}
          </button>
          {dropError && <p className="mt-1 text-sm text-red-600">{t('public.verify.dropError')}</p>}
        </div>

        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          {t('public.verify.hashLabel')}
          <textarea
            rows={3}
            value={exportHash}
            onChange={(e) => setExportHash(e.target.value)}
            placeholder={t('public.verify.hashPlaceholder')}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs dark:border-slate-600 dark:bg-slate-900"
          />
        </label>
        <button
          type="submit"
          disabled={busy || dropBusy || !isValidExportHash(normalizeExportHashHex(exportHash))}
          className="w-full rounded-lg bg-ocean-600 py-2.5 text-sm font-semibold text-white hover:bg-ocean-700 disabled:opacity-60"
        >
          {busy ? t('common.loading') : t('public.verify.submit')}
        </button>
      </form>

      {rateLimited && <p className="text-sm text-amber-800 dark:text-amber-300">{t('public.verify.rateLimited')}</p>}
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
          {result.found && result.hasExportHash && !result.valid && (
            <p className="mt-2 text-sm">{t('public.verify.legacyHint')}</p>
          )}
        </div>
      )}
    </div>
  );
}