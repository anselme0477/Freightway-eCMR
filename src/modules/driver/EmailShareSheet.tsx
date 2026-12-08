import { useCallback, useEffect, useState } from 'react';
import { BookmarkPlus, History, Send, Trash2 } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { useTenant } from '../../lib/useTenant';
import { formatTimestamp } from '../ecmr/format';
import { shareEcmrPdfByEmail, type EmailRecipientRole, type EmailShareResult } from '../ecmr/ecmrEmailShare';
import {
  deleteEcmrEmailContact,
  fetchEcmrEmailContacts,
  fetchEcmrEmailLog,
  logEcmrEmailSent,
  saveEcmrEmailContact,
  touchEcmrEmailContact,
  type EcmrEmailContact,
  type EcmrEmailLogEntry,
} from '../ecmr/ecmrContacts';
import type { EcmrOrder } from '../ecmr/types';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ROLES: EmailRecipientRole[] = ['consignee', 'carrier'];

type EmailShareSheetProps = {
  order: EcmrOrder;
  onDone: (result: EmailShareResult) => void;
  onCancel: () => void;
};

type Tab = 'compose' | 'history';

const roleButtonClass = (active: boolean) =>
  `rounded-lg border px-4 py-2 text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ocean-500 ${
    active
      ? 'border-ocean-600 bg-ocean-600 text-white'
      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
  }`;

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-ocean-500 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white';

const tabButtonClass = (active: boolean) =>
  `flex-1 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ocean-500 ${
    active
      ? 'bg-ocean-600 text-white shadow-sm'
      : 'text-slate-700 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800'
  }`;

export function EmailShareSheet({ order, onDone, onCancel }: EmailShareSheetProps) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const [tab, setTab] = useState<Tab>('compose');
  const [role, setRole] = useState<EmailRecipientRole>('consignee');
  const [address, setAddress] = useState('');
  const [label, setLabel] = useState('');
  const [contacts, setContacts] = useState<EcmrEmailContact[]>([]);
  const [contactsLoading, setContactsLoading] = useState(true);
  const [contactsError, setContactsError] = useState(false);
  const [log, setLog] = useState<EcmrEmailLogEntry[]>([]);
  const [logLoading, setLogLoading] = useState(true);
  const [logError, setLogError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const loadContacts = useCallback(async (targetRole: EmailRecipientRole) => {
    setContactsLoading(true);
    setContactsError(false);
    try {
      setContacts(await fetchEcmrEmailContacts(targetRole));
    } catch {
      setContacts([]);
      setContactsError(true);
    } finally {
      setContactsLoading(false);
    }
  }, []);

  const loadLog = useCallback(async () => {
    setLogLoading(true);
    setLogError(false);
    try {
      setLog(await fetchEcmrEmailLog());
    } catch {
      setLog([]);
      setLogError(true);
    } finally {
      setLogLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContacts(role);
  }, [role, loadContacts]);

  useEffect(() => {
    if (tab === 'history') loadLog();
  }, [tab, loadLog]);

  const send = async () => {
    const trimmed = address.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      setError(t('sign.email.invalidEmail'));
      return;
    }
    setSending(true);
    setError(null);
    setStatus(null);
    try {
      const result = await shareEcmrPdfByEmail(order, trimmed, role);
      const match = contacts.find((contact) => contact.email.toLowerCase() === trimmed.toLowerCase());
      if (match) touchEcmrEmailContact(match.id).catch(() => undefined);
      if (tenant) {
        logEcmrEmailSent({
          tenantId: tenant.id,
          ecmrId: order.id,
          referenceNumber: order.referenceNumber,
          recipientRole: role,
          recipientEmail: trimmed,
          deliveryStatus: result,
        })
          .then(() => loadLog())
          .catch(() => undefined);
      }
      onDone(result);
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') {
        onCancel();
        return;
      }
      setError(t('sign.email.failed'));
    } finally {
      setSending(false);
    }
  };

  const save = async () => {
    const trimmed = address.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      setError(t('sign.email.invalidEmail'));
      return;
    }
    setError(null);
    setStatus(null);
    try {
      if (!tenant) return;
      const saved = await saveEcmrEmailContact(tenant.id, role, trimmed, label.trim());
      setContacts((current) => [saved, ...current.filter((contact) => contact.id !== saved.id)]);
      setLabel('');
      setStatus(t('sign.email.savedOk'));
    } catch (cause) {
      const code = typeof cause === 'object' && cause !== null && 'code' in cause ? String(cause.code) : '';
      if (code === '23505') {
        setStatus(t('sign.email.savedOk'));
        return;
      }
      setStatus(t('sign.email.saveFailed'));
    }
  };

  const remove = async (contact: EcmrEmailContact) => {
    if (!window.confirm(t('sign.email.removeConfirm'))) return;
    setError(null);
    setStatus(null);
    try {
      await deleteEcmrEmailContact(contact.id);
      setContacts((current) => current.filter((item) => item.id !== contact.id));
    } catch {
      setStatus(t('sign.email.removeFailed'));
    }
  };

  return (
    <div className="animate-fade-in space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900">
      <div className="flex gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800" role="tablist" aria-label={t('sign.email.title')}>
        <button type="button" role="tab" aria-selected={tab === 'compose'} onClick={() => setTab('compose')} className={tabButtonClass(tab === 'compose')}>
          <Send className="h-4 w-4" aria-hidden="true" />
          {t('sign.email.tab.compose')}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'history'} onClick={() => setTab('history')} className={tabButtonClass(tab === 'history')}>
          <History className="h-4 w-4" aria-hidden="true" />
          {t('sign.email.tab.history')}
        </button>
      </div>

      {tab === 'compose' && (
        <div className="space-y-3">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              {t('sign.email.to')}
            </p>
            <div className="flex gap-2">
              {ROLES.map((candidate) => (
                <button
                  key={candidate}
                  type="button"
                  onClick={() => {
                    setRole(candidate);
                    setStatus(null);
                    setError(null);
                  }}
                  aria-pressed={role === candidate}
                  className={roleButtonClass(role === candidate)}
                >
                  {t(candidate === 'consignee' ? 'sign.email.role.consignee' : 'sign.email.role.carrier')}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              {t('sign.email.saved')}
            </p>
            {contactsLoading ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">...</p>
            ) : contactsError ? (
              <p role="alert" className="text-sm font-medium text-danger-700 dark:text-danger-500">
                {t('sign.email.saveFailed')}
              </p>
            ) : contacts.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">{t('sign.email.none')}</p>
            ) : (
              <ul className="max-h-32 space-y-1 overflow-y-auto" aria-label={t('sign.email.saved')}>
                {contacts.map((contact) => (
                  <li
                    key={contact.id}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setAddress(contact.email);
                        setError(null);
                        setStatus(null);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="block truncate text-sm font-medium text-slate-900 dark:text-white">
                        {contact.label || contact.email}
                      </span>
                      {contact.label && (
                        <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{contact.email}</span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(contact)}
                      aria-label={`${t('sign.email.remove')} ${contact.email}`}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-danger-50 hover:text-danger-700 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:text-slate-400 dark:hover:bg-danger-900/40 dark:hover:text-danger-500"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              {t('sign.email.address')}
            </span>
            <input
              type="email"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder={t('sign.email.addressPlaceholder')}
              className={inputClass}
            />
          </label>

          <div className="flex gap-2">
            <input
              type="text"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder={t('sign.email.labelPlaceholder')}
              aria-label={t('sign.email.labelPlaceholder')}
              className={`${inputClass} flex-1`}
            />
            <button
              type="button"
              onClick={save}
              className="inline-flex items-center gap-2 rounded-lg border border-ocean-600 px-3 py-2 text-sm font-semibold text-ocean-700 transition-colors hover:bg-ocean-50 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-ocean-400 dark:text-ocean-300 dark:hover:bg-ocean-900/40"
            >
              <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
              {t('sign.email.save')}
            </button>
          </div>

          {error && (
            <p role="alert" className="text-sm font-medium text-danger-700 dark:text-danger-500">
              {error}
            </p>
          )}
          {status && (
            <p role="status" className="text-sm font-medium text-success-700 dark:text-success-500">
              {status}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={send}
              disabled={sending}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-ocean-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-ocean-700 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:ring-offset-2 disabled:opacity-60 dark:focus:ring-offset-slate-900"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {t('sign.email.send')}
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-2">
          {logLoading ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">...</p>
          ) : logError ? (
            <div className="space-y-2">
              <p role="alert" className="text-sm font-medium text-danger-700 dark:text-danger-500">
                {t('sign.history.loadFailed')}
              </p>
              <button
                type="button"
                onClick={loadLog}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-600 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                {t('common.retry')}
              </button>
            </div>
          ) : log.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">{t('sign.history.empty')}</p>
          ) : (
            <ul className="max-h-72 space-y-2 overflow-y-auto" aria-label={t('sign.email.tab.history')}>
              {log.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {entry.referenceNumber}
                    </span>
                    <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                      {t('sign.history.sentAt', { time: formatTimestamp(entry.sentAt) })}
                    </span>
                  </div>
                  <p className="truncate text-sm text-slate-700 dark:text-slate-300">
                    {t(entry.recipientRole === 'carrier' ? 'sign.email.role.carrier' : 'sign.email.role.consignee')}
                    {' · '}
                    {entry.recipientEmail}
                  </p>
                  <p
                    className={`text-xs font-medium ${
                      entry.deliveryStatus === 'shared'
                        ? 'text-success-700 dark:text-success-500'
                        : 'text-amber-700 dark:text-amber-500'
                    }`}
                  >
                    {t(entry.deliveryStatus === 'shared' ? 'sign.history.status.shared' : 'sign.history.status.draft')}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
