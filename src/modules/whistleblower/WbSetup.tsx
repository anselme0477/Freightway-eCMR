import { useState } from 'react';
import { Check, Copy, Download, KeyRound, Link2, Lock } from 'lucide-react';
import { useI18n, type TranslationKey } from '../../i18n/I18nProvider';
import { supabase } from '../../lib/supabase';
import { useTenant } from '../../lib/useTenant';
import { useQrCode } from './useQrCode';

type OnboardingStep = 1 | 2 | 3;

type AdminInboxProps = {
  onUnlocked: (adminKey: string) => void;
};

export function WbSetup({ onUnlocked }: AdminInboxProps) {
  const { t } = useI18n();
  const { tenant, refresh } = useTenant();
  const { dataUrl, reportUrl } = useQrCode();
  const [step, setStep] = useState<OnboardingStep>(1);
  const [companyName, setCompanyName] = useState('');
  const [nameError, setNameError] = useState(false);
  const [adminKey, setAdminKey] = useState('');
  const [keyCopied, setKeyCopied] = useState(false);
  const [keyConfirmed, setKeyConfirmed] = useState(false);
  const [slug, setSlug] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [onboardError, setOnboardError] = useState<string | null>(null);

  // Unlock form for already-onboarded tenants
  const [unlockKey, setUnlockKey] = useState('');
  const [unlockError, setUnlockError] = useState(false);
  const [unlocking, setUnlocking] = useState(false);

  const isOnboarded = Boolean(tenant?.slug);

  const generateKey = () => {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join('');
  };

  const handleStep1Next = () => {
    if (companyName.trim().length < 2) {
      setNameError(true);
      return;
    }
    setNameError(false);
    const base = companyName
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 30);
    const suffix = Math.random().toString(36).slice(2, 8);
    setSlug(`${base}-${suffix}`.slice(0, 40));
    setStep(2);
  };

  const handleStep2Next = () => {
    if (!adminKey) {
      setAdminKey(generateKey());
      return;
    }
    setKeyConfirmed(true);
    setStep(3);
  };

  const handleCreate = async () => {
    setSubmitting(true);
    setOnboardError(null);
    const { error } = await supabase.rpc('onboard_tenant', {
      p_name: companyName.trim(),
      p_slug: slug,
      p_admin_key: adminKey,
    });
    setSubmitting(false);

    if (error) {
      setOnboardError(t('common.error'));
      return;
    }
    await refresh();
    onUnlocked(adminKey);
  };

  const handleUnlock = async () => {
    setUnlocking(true);
    setUnlockError(false);
    const { data, error } = await supabase.rpc('admin_list_reports', {
      p_slug: tenant?.slug,
      p_admin_key: unlockKey,
    });
    setUnlocking(false);

    if (error || !Array.isArray(data)) {
      setUnlockError(true);
      return;
    }
    onUnlocked(unlockKey);
  };

  const copyToClipboard = (text: string, onDone: () => void) => {
    navigator.clipboard.writeText(text).then(onDone).catch(() => {});
  };

  if (isOnboarded) {
    return (
      <div className="mx-auto max-w-md space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-ocean-100 text-ocean-600 dark:bg-ocean-900/40 dark:text-ocean-300">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-semibold">{t('wb.unlock.title')}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">{t('wb.unlock.desc')}</p>
            </div>
          </div>

          <label className="block text-sm font-medium">
            {t('wb.unlock.key')}
            <input
              type="password"
              value={unlockKey}
              onChange={(e) => {
                setUnlockKey(e.target.value);
                setUnlockError(false);
              }}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>

          {unlockError && (
            <p role="alert" className="mt-3 rounded-md bg-danger-50 px-3 py-2 text-sm text-danger-700 dark:bg-danger-900/40 dark:text-danger-300">
              {t('wb.unlock.invalid')}
            </p>
          )}

          <button
            type="button"
            onClick={() => void handleUnlock()}
            disabled={unlocking || !unlockKey}
            className="mt-4 w-full rounded-md bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ocean-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {unlocking ? t('common.loading') : t('wb.unlock.submit')}
          </button>
        </div>

        <QrCodeSection dataUrl={dataUrl} reportUrl={reportUrl} t={t} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold">{t('wb.onboard.title')}</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t('wb.onboard.intro')}</p>

        <div className="mt-6 flex items-center gap-2">
          {[1, 2, 3].map((num) => (
            <div key={num} className="flex items-center gap-2">
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                  step >= num ? 'bg-ocean-600 text-white' : 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                }`}
              >
                {step > num ? <Check className="h-4 w-4" aria-hidden="true" /> : num}
              </span>
              {num < 3 && <span className={`h-0.5 w-8 ${step > num ? 'bg-ocean-600' : 'bg-slate-200 dark:bg-slate-700'}`} />}
            </div>
          ))}
        </div>

        <div className="mt-6">
          {step === 1 && (
            <div className="space-y-4">
              <p className="text-sm font-medium">{t('wb.onboard.step1')}</p>
              <label className="block text-sm font-medium">
                {t('wb.onboard.companyName')}
                <input
                  value={companyName}
                  onChange={(e) => {
                    setCompanyName(e.target.value);
                    setNameError(false);
                  }}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </label>
              {nameError && (
                <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-sm text-danger-700 dark:bg-danger-900/40 dark:text-danger-300">
                  {t('wb.onboard.nameInvalid')}
                </p>
              )}
              <button
                type="button"
                onClick={handleStep1Next}
                className="w-full rounded-md bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ocean-700"
              >
                {t('common.next')}
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <p className="text-sm font-medium">{t('wb.onboard.step2')}</p>
              {!adminKey ? (
                <button
                  type="button"
                  onClick={handleStep2Next}
                  className="flex w-full items-center justify-center gap-2 rounded-md border border-ocean-300 px-4 py-3 text-sm font-medium text-ocean-700 transition-colors hover:bg-ocean-50 dark:border-ocean-700 dark:text-ocean-300 dark:hover:bg-ocean-900/30"
                >
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  {t('wb.onboard.keyTitle')}
                </button>
              ) : (
                <>
                  <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                    {t('wb.onboard.keyWarning')}
                  </div>
                  <code className="block break-all rounded-md border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
                    {adminKey}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(adminKey, () => {
                      setKeyCopied(true);
                      setTimeout(() => setKeyCopied(false), 2000);
                    })}
                    className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {keyCopied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                    {keyCopied ? t('wb.onboard.copied') : t('wb.onboard.copy')}
                  </button>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={keyConfirmed} onChange={(e) => setKeyConfirmed(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
                    {t('wb.onboard.confirm')}
                  </label>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {t('common.back')}
                    </button>
                    <button
                      type="button"
                      onClick={handleStep2Next}
                      disabled={!keyConfirmed}
                      className="flex-1 rounded-md bg-ocean-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ocean-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {t('common.next')}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <p className="text-sm font-medium">{t('wb.onboard.step3')}</p>
              <div className="rounded-md border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('wb.onboard.companyName')}</p>
                <p className="font-medium">{companyName}</p>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">URL</p>
                <p className="font-mono text-xs break-all">{reportUrl ?? `…/#report?slug=${slug}`}</p>
              </div>

              {onboardError && (
                <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-sm text-danger-700 dark:bg-danger-900/40 dark:text-danger-300">
                  {onboardError}
                </p>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {t('common.back')}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCreate()}
                  disabled={submitting}
                  className="flex-1 rounded-md bg-ocean-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ocean-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? t('common.loading') : t('wb.onboard.create')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function QrCodeSection({
  dataUrl,
  reportUrl,
  t,
}: {
  dataUrl: string | null;
  reportUrl: string | null;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}) {
  const [linkCopied, setLinkCopied] = useState(false);

  const copyLink = () => {
    if (!reportUrl) return;
    navigator.clipboard.writeText(reportUrl).then(() => {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    });
  };

  const downloadQr = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = 'whistleblower-qr.png';
    link.click();
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-center gap-2">
        <Link2 className="h-5 w-5 text-ocean-600 dark:text-ocean-400" aria-hidden="true" />
        <h3 className="font-semibold">{t('wb.qr.title')}</h3>
      </div>
      <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">{t('wb.qr.hint')}</p>

      {dataUrl ? (
        <img src={dataUrl} alt={t('wb.qr.title')} className="mx-auto rounded-lg border border-slate-200 dark:border-slate-700" />
      ) : (
        <div className="mx-auto h-60 w-60 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={copyLink}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {linkCopied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {linkCopied ? t('wb.onboard.copied') : t('wb.qr.copyLink')}
        </button>
        <button
          type="button"
          onClick={downloadQr}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          {t('wb.qr.download')}
        </button>
        <a
          href={reportUrl ?? '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {t('wb.qr.preview')}
        </a>
      </div>
    </div>
  );
}
