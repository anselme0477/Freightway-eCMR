import { useI18n } from '../../i18n/I18nProvider';
import { STATUS_LABEL_KEY, STATUS_TONE } from './status';
import type { EcmrStatus } from './types';

export function EcmrStatusBadge({ status }: { status: EcmrStatus }) {
  const { t } = useI18n();
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_TONE[status]}`}>
      {t(STATUS_LABEL_KEY[status])}
    </span>
  );
}
