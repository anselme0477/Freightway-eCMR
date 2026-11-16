import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Lock, Send } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { supabase } from '../../lib/supabase';
import { useTenant } from '../../lib/useTenant';
import { REPORT_STATUSES, type ReportMessage, type ReportStatus, type ReportSummary, type ReportThread } from './types';

type InboxView = 'list' | 'thread';

export function WbInbox({ adminKey, onLock }: { adminKey: string; onLock: () => void }) {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const [view, setView] = useState<InboxView>('list');
  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [thread, setThread] = useState<ReportThread | null>(null);
  const [threadLoading, setThreadLoading] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(false);
    const { data, error: rpcError } = await supabase.rpc('admin_list_reports', {
      p_slug: tenant?.slug,
      p_admin_key: adminKey,
    });
    setLoading(false);

    if (rpcError || !Array.isArray(data)) {
      setError(true);
      return;
    }
    setReports(data as ReportSummary[]);
  }, [tenant?.slug, adminKey]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const openThread = useCallback(
    async (reportId: string) => {
      setSelectedId(reportId);
      setView('thread');
      setThreadLoading(true);
      setThread(null);
      const { data, error: rpcError } = await supabase.rpc('admin_get_thread', {
        p_slug: tenant?.slug,
        p_admin_key: adminKey,
        p_report_id: reportId,
      });
      setThreadLoading(false);

      if (rpcError || !data) {
        setError(true);
        return;
      }
      setThread(data as ReportThread);
    },
    [tenant?.slug, adminKey],
  );

  const handleReply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedId || !replyText.trim()) return;
    setSendingReply(true);
    const { error: rpcError } = await supabase.rpc('admin_reply', {
      p_slug: tenant?.slug,
      p_admin_key: adminKey,
      p_report_id: selectedId,
      p_body: replyText.trim(),
    });
    setSendingReply(false);

    if (rpcError) {
      setError(true);
      return;
    }
    setReplyText('');
    void openThread(selectedId);
    void loadReports();
  };

  const handleStatusChange = async (status: ReportStatus) => {
    if (!selectedId) return;
    setStatusUpdating(true);
    const { error: rpcError } = await supabase.rpc('admin_set_status', {
      p_slug: tenant?.slug,
      p_admin_key: adminKey,
      p_report_id: selectedId,
      p_status: status,
    });
    setStatusUpdating(false);

    if (rpcError) {
      setError(true);
      return;
    }
    void openThread(selectedId);
    void loadReports();
  };

  if (loading) {
    return <p className="py-12 text-center text-sm text-slate-600 dark:text-slate-400">{t('common.loading')}</p>;
  }

  if (error && view === 'list') {
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('common.connectionError')}</p>
        <button
          type="button"
          onClick={() => void loadReports()}
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium transition-colors hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          {t('common.retry')}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{t('wb.inbox.title')}</h2>
        <button
          type="button"
          onClick={onLock}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          {t('wb.inbox.lock')}
        </button>
      </div>

      {view === 'list' && (
        <>
          {reports.length === 0 ? (
            <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              {t('wb.inbox.empty')}
            </p>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
                  <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                    <tr>
                      <th className="px-4 py-3">{t('wb.col.category')}</th>
                      <th className="px-4 py-3">{t('wb.col.received')}</th>
                      <th className="px-4 py-3">{t('wb.col.status')}</th>
                      <th className="px-4 py-3">{t('wb.col.messages')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {reports.map((report) => (
                      <tr
                        key={report.id}
                        onClick={() => void openThread(report.id)}
                        className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <td className="px-4 py-3 font-medium">{t(`wb.cat.${report.category}`)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-400">
                          {new Date(report.created_at).toLocaleDateString()}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <StatusBadge status={report.status} t={t} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-400">{report.message_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {view === 'thread' && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => {
              setView('list');
              setThread(null);
              setSelectedId(null);
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ocean-700 transition-colors hover:text-ocean-800 dark:text-ocean-400 dark:hover:text-ocean-300"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t('wb.inbox.title')}
          </button>

          {threadLoading && <p className="py-8 text-center text-sm text-slate-600 dark:text-slate-400">{t('common.loading')}</p>}

          {thread && (
            <>
              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold">{t('wb.thread.title')}</h3>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-500 dark:text-slate-400">{t('wb.thread.setStatus')}</label>
                    <select
                      value={thread.status}
                      disabled={statusUpdating}
                      onChange={(e) => void handleStatusChange(e.target.value as ReportStatus)}
                      className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      {REPORT_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {t(`wb.status.${status}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mb-2 flex items-center gap-3 text-sm">
                  <span className="font-medium">{t(`wb.cat.${thread.category}`)}</span>
                  <StatusBadge status={thread.status} t={t} />
                </div>

                <div className="space-y-3">
                  {thread.messages.length === 0 && (
                    <p className="py-4 text-center text-sm text-slate-500 dark:text-slate-400">{t('wb.thread.empty')}</p>
                  )}
                  {thread.messages.map((message, index) => (
                    <MessageBubble key={index} message={message} t={t} />
                  ))}
                </div>
              </div>

              <form onSubmit={handleReply} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <label className="block text-sm font-medium">
                  <span className="sr-only">{t('wb.thread.replyPlaceholder')}</span>
                  <textarea
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    rows={3}
                    placeholder={t('wb.thread.replyPlaceholder')}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </label>
                <div className="mt-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={sendingReply || !replyText.trim()}
                    className="inline-flex items-center gap-2 rounded-md bg-ocean-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ocean-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    {sendingReply ? t('common.loading') : t('wb.thread.send')}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status, t }: { status: ReportStatus; t: (key: never) => string }) {
  const colors: Record<ReportStatus, string> = {
    new: 'bg-ocean-100 text-ocean-700 dark:bg-ocean-900/40 dark:text-ocean-300',
    in_review: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
    closed: 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
  };
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${colors[status]}`}>{t(`wb.status.${status}` as never)}</span>;
}

function MessageBubble({ message, t }: { message: ReportMessage; t: (key: never) => string }) {
  const isAdmin = message.sender === 'admin';
  return (
    <div className={`flex ${isAdmin ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[80%] rounded-lg px-4 py-2.5 text-sm ${
          isAdmin
            ? 'bg-ocean-600 text-white'
            : 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
        }`}
      >
        <p className="mb-1 text-xs font-medium opacity-80">
          {isAdmin ? t('wb.thread.sender.admin' as never) : t('wb.thread.sender.reporter' as never)}
        </p>
        <p className="whitespace-pre-wrap break-words">{message.body}</p>
        <p className="mt-1 text-xs opacity-60">{new Date(message.created_at).toLocaleString()}</p>
      </div>
    </div>
  );
}
