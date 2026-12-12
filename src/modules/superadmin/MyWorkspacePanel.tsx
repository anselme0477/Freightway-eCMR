import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { PLANS, type Plan } from '../../lib/planConfig';
import { useRouter } from '../../lib/router';
import { useTenant } from '../../lib/useTenant';
import { superAdminUpdateTenant } from './superAdminApi';

export function MyWorkspacePanel() {
  const { t } = useI18n();
  const { tenant, role, refresh } = useTenant();
  const { navigate } = useRouter();
  const [draftPlan, setDraftPlan] = useState<Plan>('start');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (tenant?.plan) setDraftPlan(tenant.plan);
  }, [tenant?.id, tenant?.plan]);

  if (!tenant) {
    return (
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/40">
        <h2 className="text-sm font-semibold text-amber-900 dark:text-amber-100">{t('superadmin.workspace.title')}</h2>
        <p className="mt-2 text-sm text-amber-800 dark:text-amber-200">{t('superadmin.workspace.noTenant')}</p>
      </section>
    );
  }

  const applyAndReload = async () => {
    setBusy(true);
    setMessage(null);
    try {
      if (draftPlan !== tenant.plan) {
        await superAdminUpdateTenant({ tenantId: tenant.id, plan: draftPlan });
      }
      await refresh();
      setMessage(t('superadmin.workspace.applied'));
    } catch {
      setMessage(t('superadmin.actionError'));
    } finally {
      setBusy(false);
    }
  };

  const goBilling = () => {
    window.location.hash = 'settings?tab=billing';
  };

  return (
    <section className="rounded-xl border border-ocean-200 bg-gradient-to-br from-ocean-50/80 to-white p-5 dark:border-ocean-900 dark:from-slate-900 dark:to-slate-950">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ocean-800 dark:text-ocean-200">
            {t('superadmin.workspace.title')}
          </h2>
          <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">{tenant.name}</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t('superadmin.workspace.hint')}</p>
        </div>
        <MotionStat
          label={t('superadmin.workspace.currentPlan')}
          value={t(`plan.${tenant.plan}` as 'plan.plus')}
        />
        {role && <MotionStat label={t('superadmin.workspace.role')} value={role} />}
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-700 dark:text-slate-300">{t('superadmin.workspace.testPlan')}</span>
          <select
            value={draftPlan}
            disabled={busy}
            onChange={(e) => setDraftPlan(e.target.value as Plan)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          >
            {PLANS.map((p) => (
              <option key={p} value={p}>
                {t(`plan.${p}` as 'plan.plus')}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={busy}
          onClick={() => void applyAndReload()}
          className="rounded-lg bg-ocean-600 px-4 py-2 text-sm font-semibold text-white hover:bg-ocean-700 disabled:opacity-50"
        >
          {t('superadmin.workspace.applyReload')}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <ShortcutBtn disabled={busy} onClick={() => navigate('dashboard')} label={t('superadmin.workspace.goDashboard')} />
        <ShortcutBtn disabled={busy} onClick={() => navigate('driver')} label={t('superadmin.workspace.goDriver')} />
        <ShortcutBtn disabled={busy} onClick={goBilling} label={t('superadmin.workspace.goBilling')} />
      </div>

      {message && (
        <p className="mt-3 text-sm text-slate-700 dark:text-slate-300" role="status">
          {message}
        </p>
      )}
    </section>
  );
}

function MotionStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white/80 px-3 py-2 dark:border-slate-700 dark:bg-slate-900/80">
      <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
      <p className="font-mono text-sm font-semibold text-slate-900 dark:text-white">{value}</p>
    </div>
  );
}

function ShortcutBtn({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
    >
      {label}
    </button>
  );
}