import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { downloadPlatformInvoiceUbl, fetchMyPlatformInvoices, type PlatformInvoiceRow } from './platformBilling';

type Props = {
  canDownload: boolean;
};

export function PlatformInvoicesPanel({ canDownload }: Props) {
  const { t } = useI18n();
  const [rows, setRows] = useState<PlatformInvoiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchMyPlatformInvoices()
      .then((data) => {
        if (active) setRows(data);
      })
      .catch(() => {
        if (active) setError(t('billing.platformInvoices.loadError'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  const onDownload = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await downloadPlatformInvoiceUbl(id);
    } catch {
      setError(t('billing.platformInvoices.downloadError'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t('billing.platformInvoices.title')}</h2>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('billing.platformInvoices.subtitle')}</p>

      {loading && <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">{t('common.loading')}</p>}
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger-700 dark:text-danger-300">
          {error}
        </p>
      )}

      {!loading && rows.length === 0 && (
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">{t('billing.platformInvoices.empty')}</p>
      )}

      {rows.length > 0 && (
        <ul className="mt-4 space-y-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800/80"
            >
              <div>
                <p className="font-medium text-slate-900 dark:text-white">
                  {row.plan ? t(`plan.${row.plan}` as 'plan.plus') : t('billing.platformInvoices.unknownPlan')}
                  {row.billing_interval ? ` · ${row.billing_interval}` : ''}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {new Date(row.created_at).toLocaleDateString()} ·{' '}
                  {row.amount_incl_eur != null ? `€${Number(row.amount_incl_eur).toFixed(2)}` : '—'}
                  {row.peppol_status !== 'skipped' ? ` · Peppol: ${row.peppol_status}` : ''}
                </p>
              </div>
              {canDownload && row.has_ubl && (
                <button
                  type="button"
                  disabled={busyId === row.id}
                  onClick={() => void onDownload(row.id)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('billing.platformInvoices.downloadUbl')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}