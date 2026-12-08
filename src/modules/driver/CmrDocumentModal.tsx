import { useEffect, useState } from 'react';
import { Download, Mail, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { downloadEcmrPdf } from '../ecmr/ecmrPdf';
import { CmrDocument } from '../ecmr/CmrDocument';
import { EcmrQrCode } from '../ecmr/EcmrQrCode';
import type { EcmrOrder } from '../ecmr/types';
import type { EmailShareResult } from '../ecmr/ecmrEmailShare';
import { EmailShareSheet } from './EmailShareSheet';
import { ShareSheet, type ShareChannel } from './ShareSheet';

type CmrDocumentModalProps = {
  order: EcmrOrder;
  onClose: () => void;
};

const SHARE_LABEL_KEY = {
  whatsapp: 'sign.share.whatsapp',
  email: 'sign.share.email',
} as const;

const EMAIL_RESULT_KEY: Record<EmailShareResult, 'sign.email.shared' | 'sign.email.draft'> = {
  shared: 'sign.email.shared',
  draft: 'sign.email.draft',
};

export function CmrDocumentModal({ order, onClose }: CmrDocumentModalProps) {
  const { t } = useI18n();
  const [sharing, setSharing] = useState(false);
  const [emailSharing, setEmailSharing] = useState(false);
  const [sharedVia, setSharedVia] = useState<ShareChannel | null>(null);
  const [emailResult, setEmailResult] = useState<EmailShareResult | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const share = (channel: ShareChannel) => {
    setSharedVia(channel);
    setSharing(false);
  };

  const handleEmailDone = (result: EmailShareResult) => {
    setEmailResult(result);
    setEmailSharing(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <button
        type="button"
        aria-label={t('common.close')}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-[1px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('cmr.title')}
        className="animate-fade-in relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-slate-100 shadow-2xl dark:bg-slate-900 sm:rounded-2xl"
      >
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">{t('cmr.title')}</p>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="space-y-4">
            <CmrDocument order={order} />
            <EcmrQrCode referenceNumber={order.referenceNumber} />
          </div>
        </div>

        <footer className="space-y-3 border-t border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          {sharing && <ShareSheet onShare={share} onCancel={() => setSharing(false)} />}
          {emailSharing && (
            <EmailShareSheet order={order} onDone={handleEmailDone} onCancel={() => setEmailSharing(false)} />
          )}
          {sharedVia && (
            <p role="status" className="text-sm font-medium text-success-700 dark:text-success-500">
              {t('sign.share.done', { channel: t(SHARE_LABEL_KEY[sharedVia]) })}
            </p>
          )}
          {emailResult && (
            <p role="status" className="text-sm font-medium text-success-700 dark:text-success-500">
              {t(EMAIL_RESULT_KEY[emailResult])}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void downloadEcmrPdf(order)}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-ocean-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-ocean-700 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {t('sign.doc.downloadFinalPdf')}
            </button>
            <button
              type="button"
              onClick={() => setSharing(true)}
              className="rounded-lg border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:ring-offset-2 dark:border-slate-600 dark:text-slate-100 dark:hover:bg-slate-800 dark:focus:ring-offset-slate-900"
            >
              {t('sign.doc.share')}
            </button>
            <button
              type="button"
              onClick={() => {
                setEmailResult(null);
                setSharing(false);
                setEmailSharing(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-ocean-600 px-4 py-3 text-sm font-semibold text-ocean-700 transition-colors hover:bg-ocean-50 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:ring-offset-2 dark:border-ocean-400 dark:text-ocean-300 dark:hover:bg-ocean-900/40 dark:focus:ring-offset-slate-900"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              {t('sign.doc.emailPdf')}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
