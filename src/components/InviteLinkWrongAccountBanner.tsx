import { useAuth } from '../lib/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { clearPendingJoinCode, readPendingJoinCode } from '../lib/joinCodeStorage';
import { useTenant } from '../lib/useTenant';

export function InviteLinkWrongAccountBanner() {
  const { t } = useI18n();
  const { signOut } = useAuth();
  const { role, loading } = useTenant();
  const pendingCode = readPendingJoinCode();

  if (loading || !pendingCode || role === 'driver' || role === null) {
    return null;
  }

  return (
    <div
      role="alert"
      className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-100"
    >
      <p className="font-semibold">{t('invite.wrongAccount.title')}</p>
      <p className="mt-1">{t('invite.wrongAccount.body')}</p>
      <button
        type="button"
        className="mt-2 font-semibold text-amber-900 underline hover:no-underline dark:text-amber-200"
        onClick={() => {
          clearPendingJoinCode();
          void signOut();
        }}
      >
        {t('invite.wrongAccount.signOut')}
      </button>
    </div>
  );
}