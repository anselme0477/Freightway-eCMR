import { useEffect, useState } from 'react';
import { FileCode, Save } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { useTenant } from '../../lib/useTenant';
import { isFeatureAllowed } from '../../lib/planFeatures';
import { downloadEcmrUblInvoice } from '../billing/downloadUbl';
import { fetchEcmrFreightBilling, saveEcmrFreightBilling } from '../billing/ecmrFreight';
import type { EcmrOrder } from '../ecmr/types';

type EcmrFreightPanelProps = {
  order: EcmrOrder;
};

export function EcmrFreightPanel({ order }: EcmrFreightPanelProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const plan = tenant?.plan ?? 'plus';
  const ublAllowed = isFeatureAllowed(plan, 'feature.ublExport');

  const [price, setPrice] = useState('');
  const [vat, setVat] = useState('21');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [ublBusy, setUblBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!order.id) {
      setLoading(false);
      return;
    }
    void fetchEcmrFreightBilling(order.id).then((b) => {
      setPrice(b.freightPriceExclVat === null ? '' : String(b.freightPriceExclVat));
      setVat(String(b.vatRatePercent));
      setLoading(false);
    });
  }, [order.id]);

  if (!order.id || loading) return null;

  const onSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const parsed = price.trim() === '' ? null : Number(price);
      if (parsed !== null && (Number.isNaN(parsed) || parsed < 0)) throw new Error('invalid');
      await saveEcmrFreightBilling(order.id, parsed, Number(vat) || 21);
      setMessage(t('billing.freight.saved'));
    } catch {
      setMessage(t('billing.freight.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const onUbl = async (withPdf: boolean) => {
    setUblBusy(true);
    try {
      await downloadEcmrUblInvoice(order, withPdf);
    } catch {
      setMessage(t('billing.ubl.error'));
    } finally {
      setUblBusy(false);
    }
  };

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-800/40">
      <p className="text-sm font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
        {t('billing.freight.title')}
      </p>
      <p className="text-xs text-slate-500 dark:text-slate-400">{t('billing.freight.hint')}</p>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm">
          <span className="text-slate-600 dark:text-slate-400">{t('billing.freight.priceExcl')}</span>
          <input
            type="number"
            min={0}
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
          />
        </label>
        <label className="block text-sm">
          <span className="text-slate-600 dark:text-slate-400">{t('billing.freight.vatRate')}</span>
          <input
            type="number"
            min={0}
            max={100}
            step="0.1"
            value={vat}
            onChange={(e) => setVat(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
          />
        </label>
      </div>
      <button
        type="button"
        disabled={saving}
        onClick={() => void onSave()}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-white dark:border-slate-600 dark:hover:bg-slate-900"
      >
        <Save className="h-4 w-4" aria-hidden="true" />
        {saving ? t('common.loading') : t('common.save')}
      </button>
      {ublAllowed && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={ublBusy}
            onClick={() => void onUbl(true)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-ocean-600 px-3 py-2 text-sm font-semibold text-white hover:bg-ocean-700 disabled:opacity-60"
          >
            <FileCode className="h-4 w-4" aria-hidden="true" />
            {t('billing.ubl.downloadWithPdf')}
          </button>
          <button
            type="button"
            disabled={ublBusy}
            onClick={() => void onUbl(false)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-ocean-300 px-3 py-2 text-sm font-semibold text-ocean-800 dark:border-ocean-700 dark:text-ocean-300"
          >
            {t('billing.ubl.downloadXmlOnly')}
          </button>
        </div>
      )}
      {!ublAllowed && <p className="text-xs text-slate-500">{t('billing.ubl.planLocked')}</p>}
      {message && <p className="text-xs text-slate-600 dark:text-slate-400">{message}</p>}
    </section>
  );
}