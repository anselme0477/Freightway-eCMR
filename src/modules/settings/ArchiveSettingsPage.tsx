import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { useTenant } from '../../lib/useTenant';
import { isFeatureAllowed } from '../../lib/planFeatures';
import {
  fetchTenantArchiveSettings,
  normalizeArchiveMode,
  saveTenantArchiveSettings,
  type ArchiveMode,
  type TenantArchiveSettings,
} from '../storage/tenantArchive';

const BASE_MODES: ArchiveMode[] = ['gdpr_staging'];
const PRO_MODES: ArchiveMode[] = ['manual', 'webhook'];

export function ArchiveSettingsPage() {
  const { t } = useI18n();
  const { tenant, role } = useTenant();
  const [settings, setSettings] = useState<TenantArchiveSettings | null>(null);
  const [mode, setMode] = useState<ArchiveMode>('gdpr_staging');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [stagingTtlHours, setStagingTtlHours] = useState(48);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const plan = tenant?.plan ?? 'plus';
  const advancedArchiveAllowed =
    isFeatureAllowed(plan, 'feature.archiveStaging') ||
    isFeatureAllowed(plan, 'feature.webhookArchive');
  const modeOptions = advancedArchiveAllowed ? [...BASE_MODES, ...PRO_MODES] : BASE_MODES;

  useEffect(() => {
    void fetchTenantArchiveSettings().then((s) => {
      setSettings(s);
      let next = normalizeArchiveMode(s.archiveMode);
      if (!advancedArchiveAllowed && (next === 'webhook' || next === 'manual')) {
        next = 'gdpr_staging';
      }
      setMode(next);
      setWebhookUrl(s.webhookUrl ?? '');
      setStagingTtlHours(s.stagingTtlHours);
    });
  }, [advancedArchiveAllowed]);

  if (role !== 'admin') {
    return (
      <p className="text-sm text-slate-600 dark:text-slate-400">{t('archive.settings.adminOnly')}</p>
    );
  }

  const onSave = async () => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const next = await saveTenantArchiveSettings({
        archiveMode: mode,
        webhookUrl: mode === 'webhook' ? webhookUrl : undefined,
        webhookSecret: webhookSecret.trim() ? webhookSecret : undefined,
        stagingTtlHours,
      });
      setSettings(next);
      setMessage(t('archive.settings.saved'));
      setWebhookSecret('');
    } catch {
      setError(t('archive.settings.saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">{t('archive.settings.title')}</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t('archive.settings.subtitle')}</p>
      </header>

      {!advancedArchiveAllowed && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {t('archive.settings.planLocked')}
        </p>
      )}

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300" htmlFor="archive-mode">
          {t('archive.settings.modeLabel')}
        </label>
        <select
          id="archive-mode"
          value={mode}
          onChange={(e) => setMode(e.target.value as ArchiveMode)}
          disabled={!advancedArchiveAllowed && modeOptions.length <= 1}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
        >
          {modeOptions.map((m) => (
            <option key={m} value={m}>
              {t(`archive.mode.${m}`)}
            </option>
          ))}
        </select>
        <p className="text-xs text-slate-500 dark:text-slate-400">{t(`archive.modeHint.${mode}`)}</p>

        {usesStagingUi(mode) && (
          <label className="block">
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{t('archive.settings.ttlLabel')}</span>
            <input
              type="number"
              min={1}
              max={168}
              value={stagingTtlHours}
              onChange={(e) => setStagingTtlHours(Number(e.target.value))}
              disabled={!advancedArchiveAllowed}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 disabled:opacity-70"
            />
          </label>
        )}

        {mode === 'webhook' && (
          <>
            <label className="block">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{t('archive.settings.webhookUrl')}</span>
              <input
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://your-server.example/hooks/freightway"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{t('archive.settings.webhookSecret')}</span>
              <input
                type="password"
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                placeholder={settings?.hasWebhookSecret ? t('archive.settings.secretPlaceholder') : ''}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
          </>
        )}

        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t('archive.settings.retentionHint', { years: settings?.metadataRetentionYears ?? 10 })}
        </p>

        <button
          type="button"
          disabled={saving}
          onClick={() => void onSave()}
          className="rounded-lg bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ocean-700 disabled:opacity-60"
        >
          {saving ? t('common.loading') : t('common.save')}
        </button>

        {message && <p className="text-sm text-success-600 dark:text-success-400">{message}</p>}
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </section>
    </div>
  );
}

function usesStagingUi(mode: ArchiveMode): boolean {
  return mode === 'gdpr_staging' || mode === 'webhook' || mode === 'manual';
}