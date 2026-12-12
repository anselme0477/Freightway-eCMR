import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { formatTimestamp } from '../ecmr/format';
import { PLANS, type Plan } from '../../lib/planConfig';
import { fetchSuperAdminAccountingExport } from '../billing/platformBilling';
import {
  fetchSuperAdminIntegrationFailures,
  fetchSuperAdminOverview,
  fetchSuperAdminPayments,
  fetchSuperAdminLegacyPdfExports,
  fetchSuperAdminTenants,
  superAdminUpdateTenant,
  type SuperAdminLegacyPdfRow,
  type SuperAdminOverview,
  type SuperAdminTenantRow,
} from './superAdminApi';
import { MyWorkspacePanel } from './MyWorkspacePanel';
import { PlanMatrixSection } from './PlanMatrixSection';

export function SuperAdminPage() {
  const { t } = useI18n();
  const [overview, setOverview] = useState<SuperAdminOverview | null>(null);
  const [tenants, setTenants] = useState<SuperAdminTenantRow[]>([]);
  const [search, setSearch] = useState('');
  const [payments, setPayments] = useState<unknown[]>([]);
  const [failures, setFailures] = useState<unknown[]>([]);
  const [legacyPdf, setLegacyPdf] = useState<SuperAdminLegacyPdfRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setError(null);
    try {
      const [ov, list, pay, fail, legacy] = await Promise.all([
        fetchSuperAdminOverview(),
        fetchSuperAdminTenants(search),
        fetchSuperAdminPayments(),
        fetchSuperAdminIntegrationFailures(),
        fetchSuperAdminLegacyPdfExports(150).catch(() => [] as SuperAdminLegacyPdfRow[]),
      ]);
      setOverview(ov);
      setTenants(list);
      setPayments(pay);
      setFailures(fail);
      setLegacyPdf(legacy);
    } catch {
      setError(t('superadmin.loadError'));
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const onSearch = () => void load();

  const onAccountingExport = async () => {
    setError(null);
    try {
      const rows = await fetchSuperAdminAccountingExport(90);
      const header = [
        'invoice_date',
        'tenant_name',
        'buyer_vat',
        'stripe_invoice_id',
        'plan',
        'billing_interval',
        'amount_excl_eur',
        'vat_amount_eur',
        'amount_incl_eur',
        'peppol_status',
        'ubl_storage_path',
      ];
      const lines = [
        header.join(','),
        ...rows.map((row) => {
          const r = row as Record<string, unknown>;
          return header
            .map((key) => {
              const raw = r[key];
              const text = raw == null ? '' : String(raw);
              return `"${text.replace(/"/g, '""')}"`;
            })
            .join(',');
        }),
      ];
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `freightway-accounting-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setError(t('superadmin.accountingExportError'));
    }
  };

  const runAction = async (tenantId: string, action: () => Promise<void>) => {
    setBusyId(tenantId);
    try {
      await action();
      await load();
    } catch {
      setError(t('superadmin.actionError'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-16">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">{t('superadmin.title')}</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t('superadmin.subtitle')}</p>
      </header>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">
          {error}
        </p>
      )}

      <MyWorkspacePanel />
      <PlanMatrixSection />

      {overview && (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi label={t('superadmin.kpi.tenants')} value={String(overview.tenantCount)} />
          <Kpi label={t('superadmin.kpi.trials')} value={String(overview.activeTrials)} />
          <Kpi label={t('superadmin.kpi.mrr')} value={`€${overview.mrrEur.toFixed(0)}`} />
          <Kpi label={t('superadmin.kpi.ecmrs')} value={String(overview.ecmrTotal)} />
          <Kpi label={t('superadmin.kpi.start')} value={String(overview.planStart)} />
          <Kpi label={t('superadmin.kpi.plus')} value={String(overview.planPlus)} />
          <Kpi label={t('superadmin.kpi.pro')} value={String(overview.planPro)} />
          <Kpi label={t('superadmin.kpi.enterprise')} value={String(overview.planEnterprise)} />
          <Kpi
            label={t('superadmin.kpi.sealedPct')}
            value={`${overview.ecmrSealedPct}% (${overview.ecmrSealed}/${overview.ecmrTotal})`}
          />
          <Kpi
            label={t('superadmin.kpi.stagingPurge')}
            value={
              overview.stagingPurgeLastRunAt
                ? `${formatTimestamp(overview.stagingPurgeLastRunAt)} · ${t('superadmin.kpi.stagingPurgeCount', {
                    count: overview.stagingPurgeLastCount ?? 0,
                  })}`
                : t('superadmin.kpi.stagingPurgeNever')
            }
          />
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t('superadmin.legacyPdf.title')}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('superadmin.legacyPdf.subtitle')}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{t('superadmin.legacyPdf.hint')}</p>
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-900">
              <tr>
                <th className="px-3 py-2">{t('superadmin.legacyPdf.col.ref')}</th>
                <th className="px-3 py-2">{t('superadmin.legacyPdf.col.tenant')}</th>
                <th className="px-3 py-2">{t('superadmin.legacyPdf.col.exportAt')}</th>
                <th className="px-3 py-2">{t('superadmin.legacyPdf.col.sealed')}</th>
              </tr>
            </thead>
            <tbody>
              {legacyPdf.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-4 text-slate-500">
                    {t('superadmin.legacyPdf.empty')}
                  </td>
                </tr>
              ) : (
                legacyPdf.map((row) => (
                  <tr key={row.ecmr_id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="px-3 py-2 font-mono text-xs">
                      {row.reference_number}
                      {row.official_cmr_number ? ` · ${row.official_cmr_number}` : ''}
                    </td>
                    <td className="px-3 py-2 text-xs">{row.tenant_name}</td>
                    <td className="px-3 py-2 text-xs">{formatTimestamp(row.export_hash_at)}</td>
                    <td className="px-3 py-2 text-xs">
                      {row.sealed_at ? formatTimestamp(row.sealed_at) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t('superadmin.tenants.title')}</h2>
        <div className="flex gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('superadmin.tenants.search')}
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          <button type="button" onClick={onSearch} className="rounded-lg bg-ocean-600 px-4 py-2 text-sm font-semibold text-white">
            {t('superadmin.tenants.searchBtn')}
          </button>
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-900">
              <tr>
                <th className="px-3 py-2">{t('superadmin.col.company')}</th>
                <th className="px-3 py-2">{t('superadmin.col.plan')}</th>
                <th className="px-3 py-2">{t('superadmin.col.billing')}</th>
                <th className="px-3 py-2">{t('superadmin.col.usage')}</th>
                <th className="px-3 py-2">{t('superadmin.col.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map((row) => {
                const usage = row.usage ?? {};
                const cmrYear = Number(usage.cmr_count_year ?? 0);
                const cmrLimit = Number(usage.cmr_limit_year ?? 0);
                const tractors = Number(usage.tractor_count ?? 0);
                const tractorLimit = Number(usage.tractor_limit ?? 0);
                const suspended = row.suspended_at !== null;
                return (
                  <tr key={row.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="px-3 py-3">
                      <div className="font-medium text-slate-900 dark:text-white">{row.name}</div>
                      <div className="text-xs text-slate-500">{row.company_vat || '—'}</div>
                    </td>
                    <td className="px-3 py-3 font-mono text-xs">{row.plan}</td>
                    <td className="px-3 py-3 text-xs">{row.billing_status}{suspended ? ' · suspended' : ''}</td>
                    <td className="px-3 py-3 text-xs">
                      CMR {cmrYear}/{cmrLimit} · tractors {tractors}/{tractorLimit}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">
                        <select
                          className="rounded border px-1 py-0.5 text-xs"
                          defaultValue={row.plan}
                          disabled={busyId === row.id}
                          onChange={(e) =>
                            void runAction(row.id, () => superAdminUpdateTenant({ tenantId: row.id, plan: e.target.value as Plan }))
                          }
                        >
                          {PLANS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                        <ActionBtn
                          disabled={busyId === row.id}
                          onClick={() => void runAction(row.id, () => superAdminUpdateTenant({ tenantId: row.id, extendTrialDays: 14 }))}
                          label="+14d trial"
                        />
                        <ActionBtn
                          disabled={busyId === row.id}
                          onClick={() => void runAction(row.id, () => superAdminUpdateTenant({ tenantId: row.id, bonusCmr: 100 }))}
                          label="+100 CMR"
                        />
                        <ActionBtn
                          disabled={busyId === row.id}
                          onClick={() =>
                            void runAction(row.id, () => superAdminUpdateTenant({ tenantId: row.id, suspended: !suspended }))
                          }
                          label={suspended ? t('superadmin.action.reactivate') : t('superadmin.action.suspend')}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void onAccountingExport()}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
        >
          {t('superadmin.accountingExport')}
        </button>
      </div>

      <section className="grid gap-6 lg:grid-cols-2">
        <LogCard title={t('superadmin.payments.title')} items={payments} empty={t('superadmin.payments.empty')} />
        <LogCard title={t('superadmin.integrations.title')} items={failures} empty={t('superadmin.integrations.empty')} />
      </section>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">{value}</p>
    </div>
  );
}

function ActionBtn({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="rounded border border-slate-300 px-2 py-0.5 text-xs hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600"
    >
      {label}
    </button>
  );
}

function LogCard({ title, items, empty }: { title: string; items: unknown[]; empty: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{empty}</p>
      ) : (
        <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-xs text-slate-600 dark:text-slate-400">
          {items.map((item, i) => (
            <li key={i} className="font-mono break-all">
              {JSON.stringify(item)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}