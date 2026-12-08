import { useRef, useState } from 'react';
import { FileSearch } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { useTenant } from '../../lib/useTenant';
import { isFeatureAllowed } from '../../lib/planFeatures';
import { extractTextFromPdfFile } from '../import/extractPdfText';
import { logPdfImport } from '../import/logPdfImport';
import { parseTransportOrderText, type TransportOrderDraft } from '../import/parseTransportOrder';

type OrderPdfImportProps = {
  onDraft: (draft: TransportOrderDraft) => void;
};

export function OrderPdfImport({ onDraft }: OrderPdfImportProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const plan = tenant?.plan ?? 'plus';
  const allowed = isFeatureAllowed(plan, 'feature.pdfOrderImport');

  const onPick = () => inputRef.current?.click();

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    setHint(null);
    try {
      const text = await extractTextFromPdfFile(file);
      await logPdfImport(file.name, text.length);
      const draft = parseTransportOrderText(text);
      onDraft(draft);
      setHint(t('import.pdf.applied'));
    } catch {
      setError(t('import.pdf.error'));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  if (!allowed) {
    return <p className="text-xs text-slate-500 dark:text-slate-400">{t('import.pdf.planLocked')}</p>;
  }

  return (
    <div className="rounded-xl border border-dashed border-ocean-300 bg-ocean-50/50 p-4 dark:border-ocean-800 dark:bg-ocean-950/30">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => void onFile(e.target.files?.[0])}
      />
      <p className="text-sm font-semibold text-ocean-900 dark:text-ocean-200">{t('import.pdf.title')}</p>
      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{t('import.pdf.hint')}</p>
      <button
        type="button"
        disabled={busy}
        onClick={onPick}
        className="mt-3 inline-flex items-center gap-2 rounded-lg border border-ocean-400 px-3 py-2 text-sm font-semibold text-ocean-800 hover:bg-white disabled:opacity-60 dark:text-ocean-200 dark:hover:bg-slate-900"
      >
        <FileSearch className="h-4 w-4" aria-hidden="true" />
        {busy ? t('import.pdf.scanning') : t('import.pdf.choose')}
      </button>
      {hint && <p className="mt-2 text-xs text-success-700 dark:text-success-400">{hint}</p>}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}