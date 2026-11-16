import { TriangleAlert } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nProvider';
import type { NotificationItem } from './orderEvents';

type DiscrepancyAlertProps = {
  item: NotificationItem | null;
  onOpen: (orderId: string) => void;
  onDismiss: () => void;
};

export function DiscrepancyAlert({ item, onOpen, onDismiss }: DiscrepancyAlertProps) {
  const { t } = useI18n();
  if (!item) return null;

  return (
    <div
      role="alert"
      className="animate-flash-alert motion-reduce:animate-none fixed inset-x-4 top-4 z-[60] mx-auto flex max-w-3xl flex-col gap-3 rounded-xl border-2 border-danger-300 p-4 text-white shadow-2xl sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-start gap-3">
        <TriangleAlert className="mt-0.5 h-6 w-6 flex-shrink-0" aria-hidden="true" />
        <p className="text-base font-semibold leading-snug">{t('notif.critical', { ref: item.referenceNumber })}</p>
      </div>
      <div className="flex flex-shrink-0 gap-2">
        <button
          type="button"
          onClick={() => onOpen(item.orderId)}
          className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-danger-700 transition-colors hover:bg-danger-50 focus:outline-none focus:ring-2 focus:ring-white"
        >
          {t('notif.view')}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-lg border border-white px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-white"
        >
          {t('notif.dismiss')}
        </button>
      </div>
    </div>
  );
}
