import type { TranslationKey } from '../i18n/locales/en';

type T = (key: TranslationKey, vars?: Record<string, string | number>) => string;

function messageOf(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    return err.message;
  }
  return '';
}

export function formatSignInError(err: unknown, t: T): string {
  const msg = messageOf(err);
  const lower = msg.toLowerCase();
  if (lower.includes('email not confirmed')) {
    return t('auth.errorEmailNotConfirmed');
  }
  if (lower.includes('invalid login credentials')) {
    return t('auth.errorInvalidCredentials');
  }
  return msg || t('auth.error');
}

export function formatJoinCodeError(err: unknown, t: T): string {
  const msg = messageOf(err);
  if (msg.includes('already belong')) {
    return t('auth.join.errorAlreadyMember');
  }
  if (msg.includes('not on the driver invite list') || msg.includes('not invited')) {
    return t('auth.join.errorNotInvited');
  }
  if (msg.includes('not found or expired')) {
    return t('auth.join.errorNotFound');
  }
  if (msg.includes('Invalid join code')) {
    return t('auth.join.errorInvalid');
  }
  if (msg.includes('Authentication required')) {
    return t('auth.join.errorAuthRequired');
  }
  return msg || t('auth.join.error');
}