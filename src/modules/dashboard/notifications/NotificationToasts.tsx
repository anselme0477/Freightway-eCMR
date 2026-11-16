import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nProvider';
import { NOTIFICATION_LABEL_KEY } from './NotificationCenter';
import type { NotificationItem } from './orderEvents';

const TOAST_DURATION_MS = 5000;

type NotificationToastsProps = {
  toasts: NotificationItem[];
  onDismiss: (id: string) => void;
  onOpen: (orderId: string) => void;
};

export function NotificationToasts({ toasts, onDismiss, onOpen }: NotificationToastsProps) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-40 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2"
    >
      {toasts.map((toast) => (
        <ToastCard key={toast.id} item={toast} onDismiss={onDismiss} onOpen={onOpen} />
      ))}
    </div>
  );
}

type ToastCardProps = {
  item: NotificationItem;
  onDismiss: (id: string) => void;
  onOpen: (orderId: string) => void;
};

function ToastCard({ item, onDismiss, onOpen }: ToastCardProps) {
  const { t } = useI18n();

  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(item.id), TOAST_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [item.id, onDismiss]);

  return (
    <div className="animate-fade-in pointer-events-auto flex items-start gap-2 rounded-xl border border-l-4 border-slate-200 border-l-ocean-600 bg-white p-3 shadow-lg dark:border-slate-700 dark:border-l-ocean-500 dark:bg-slate-900">
      <button
        type="button"
        onClick={() => onOpen(item.orderId)}
        className="min-w-0 flex-1 rounded-md px-1 py-0.5 text-left focus:outline-none focus:ring-2 focus:ring-ocean-500"
      >
        <span className="block text-sm font-semibold text-slate-900 dark:text-white">
          {t(NOTIFICATION_LABEL_KEY[item.kind], { ref: item.referenceNumber })}
        </span>
        <span className="block text-xs font-medium text-ocean-700 dark:text-ocean-300">{t('notif.view')}</span>
      </button>
      <button
        type="button"
        aria-label={t('notif.dismiss')}
        onClick={() => onDismiss(item.id)}
        className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
