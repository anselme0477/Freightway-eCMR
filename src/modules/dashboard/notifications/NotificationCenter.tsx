import { useState } from 'react';
import { Bell, CircleCheck, FileUp, TriangleAlert } from 'lucide-react';
import { useI18n, type TranslationKey } from '../../../i18n/I18nProvider';
import { formatTimestamp } from '../../ecmr/format';
import type { NotificationItem, OrderEventKind } from './orderEvents';

export const NOTIFICATION_LABEL_KEY: Record<OrderEventKind, TranslationKey> = {
  uploaded: 'notif.uploaded',
  completed: 'notif.completed',
  discrepancy: 'notif.discrepancy',
};

const KIND_ICON = {
  uploaded: FileUp,
  completed: CircleCheck,
  discrepancy: TriangleAlert,
} satisfies Record<OrderEventKind, typeof FileUp>;

const KIND_TONE: Record<OrderEventKind, string> = {
  uploaded: 'bg-ocean-100 text-ocean-700 dark:bg-ocean-900/50 dark:text-ocean-400',
  completed: 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-500',
  discrepancy: 'bg-danger-100 text-danger-700 dark:bg-danger-500/20 dark:text-danger-300',
};

type NotificationCenterProps = {
  items: NotificationItem[];
  unreadCount: number;
  onMarkAllRead: () => void;
  onOpen: (orderId: string) => void;
};

export function NotificationCenter({ items, unreadCount, onMarkAllRead, onOpen }: NotificationCenterProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  const handleOpenOrder = (orderId: string) => {
    setOpen(false);
    onOpen(orderId);
  };

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={t('notif.bell', { n: unreadCount })}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger-600 px-1 text-[11px] font-bold leading-none text-white ring-2 ring-white dark:ring-slate-950"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label={t('common.close')}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default"
          />
          <div
            role="dialog"
            aria-label={t('notif.title')}
            className="animate-fade-in absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{t('notif.title')}</p>
              <button
                type="button"
                disabled={unreadCount === 0}
                onClick={onMarkAllRead}
                className="text-xs font-semibold text-ocean-700 hover:underline disabled:cursor-not-allowed disabled:text-slate-400 dark:text-ocean-300 dark:disabled:text-slate-500"
              >
                {t('notif.markAll')}
              </button>
            </header>

            {items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-400">{t('notif.empty')}</p>
            ) : (
              <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                {items.map((item) => {
                  const Icon = KIND_ICON[item.kind];
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleOpenOrder(item.orderId)}
                        className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 focus:bg-slate-50 focus:outline-none dark:hover:bg-slate-800/60 dark:focus:bg-slate-800/60"
                      >
                        <span className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ${KIND_TONE[item.kind]}`}>
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                            {t(NOTIFICATION_LABEL_KEY[item.kind], { ref: item.referenceNumber })}
                          </span>
                          <time dateTime={item.createdAt} className="block font-mono text-xs text-slate-600 dark:text-slate-400">
                            {formatTimestamp(item.createdAt)}
                          </time>
                        </span>
                        {!item.read && <span aria-hidden="true" className="mt-2 h-2 w-2 flex-shrink-0 rounded-full bg-ocean-600" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
