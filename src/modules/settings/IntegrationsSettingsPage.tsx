import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { useTenant } from '../../lib/useTenant';
import { isFeatureAllowed } from '../../lib/planFeatures';
import {
  fetchTenantIntegrationSettings,
  saveTenantIntegrationSettings,
  type TenantIntegrationSettings,
} from '../integrations/tenantIntegrations';

export function IntegrationsSettingsPage() {
  const { t } = useI18n();
  const { tenant, role } = useTenant();
  const plan = tenant?.plan ?? 'plus';
  const calendarAllowed = isFeatureAllowed(plan, 'feature.googleCalendar');

  const [calendarEnabled, setCalendarEnabled] = useState(false);
  const [defaultEventMinutes, setDefaultEventMinutes] = useState(120);
  const [timezone, setTimezone] = useState('Europe/Brussels');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetchTenantIntegrationSettings().then((s) => {
      setCalendarEnabled(s.calendarEnabled);
      setDefaultEventMinutes(s.defaultEventMinutes);
      setTimezone(s.timezone);
    });
  }, []);

  if (role !== 'owner' && role !== 'dispatcher') {
    return <p className="text-sm text-slate-600">{t('integrations.settings.viewerOnly')}</p>;
  }

  const onSave = async () => {
    if (role !== 'owner') return;
    setSaving(true);
    setError(null);
    setMessage(null);
    const payload: TenantIntegrationSettings = { calendarEnabled, defaultEventMinutes, timezone };
    try {
      await saveTenantIntegrationSettings(payload);
      setMessage(t('integrations.settings.saved'));
    } catch {
      setError(t('integrations.settings.saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">{t('integrations.settings.title')}</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t('integrations.settings.subtitle')}</p>
      </header>

      {!calendarAllowed && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {t('integrations.settings.planLocked')}
        </p>
      )}

      <p className="text-xs text-slate-500">{t('integrations.settings.dashboardHint')}</p>

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={calendarEnabled}
            disabled={!calendarAllowed || role !== 'owner'}
            onChange={(e) => setCalendarEnabled(e.target.checked)}
          />
          {t('integrations.calendar.enable')}
        </label>
        <p className="text-xs text-slate-500">{t('integrations.calendar.hint')}</p>

        <label className="block text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-300">{t('integrations.calendar.duration')}</span>
          <input
            type="number"
            min={15}
            max={480}
            value={defaultEventMinutes}
            disabled={role !== 'owner'}
            onChange={(e) => setDefaultEventMinutes(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-300">{t('integrations.calendar.timezone')}</span>
          <input
            value={timezone}
            disabled={role !== 'owner'}
            onChange={(e) => setTimezone(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
          />
        </label>

        {role === 'owner' && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void onSave()}
            className="rounded-lg bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ocean-700 disabled:opacity-60"
          >
            {saving ? t('common.loading') : t('common.save')}
          </button>
        )}

        {message && <p className="text-sm text-success-600">{message}</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </section>
    </div>
  );
}