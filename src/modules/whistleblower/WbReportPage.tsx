import { useState, type FormEvent } from 'react';
import { Check, Copy, ShieldCheck } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { supabase } from '../../lib/supabase';
import { REPORT_CATEGORIES, type ReportCategory, type ReportMessage, type ReportThread } from './types';

type ReportPhase = 'form' | 'code' | 'check' | 'thread';

export function WbReportPage({ slug }: { slug: string }) {
  const { t } = useI18n();
  const [phase, setPhase] = useState<ReportPhase>('form');
  const [category, setCategory] = useState<ReportCategory>('fraud');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [trackingCode, setTrackingCode] = useState('');
  const [codeCopied, setCodeCopied] = useState(false);

  // Check thread state
  const [checkCode, setCheckCode] = useState('');
  const [checkError, setCheckError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [thread, setThread] = useState<ReportThread | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (body.trim().length < 20) {
      setSubmitError(t('wb.report.tooShort'));
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    const { data, error } = await supabase.rpc('submit_report', {
      p_slug: slug,
      p_category: category,
      p_body: body.trim(),
    });
    setSubmitting(false);

    if (error) {
      setSubmitError(error.message.includes('not available') ? t('wb.report.channelMissing') : t('common.error'));
      return;
    }
    if (typeof data === 'string') {
      setTrackingCode(data);
      setPhase('code');
    }
  };

  const handleCheck = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setChecking(true);
    setCheckError(null);
    setThread(null);
    const { data, error } = await supabase.rpc('get_report_thread', { p_token: checkCode.trim() });
    setChecking(false);

    if (error) {
      setCheckError(t('wb.report.codeNotFound'));
      return;
    }
    if (data) {
      setThread(data as ReportThread);
      setPhase('thread');
    }
  };

  const handleReply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!replyText.trim()) return;
    setSendingReply(true);
    const { error } = await supabase.rpc('reporter_send_message', {
      p_token: checkCode.trim(),
      p_body: replyText.trim(),
    });
    setSendingReply(false);

    if (error) {
      setCheckError(t('common.error'));
      return;
    }
    setReplyText('');
    // Reload thread
    const { data } = await supabase.rpc('get_report_thread', { p_token: checkCode.trim() });
    if (data) setThread(data as ReportThread);
  };

  const resetForm = () => {
    setCategory('fraud');
    setBody('');
    setSubmitError(null);
    setPhase('form');
  };

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-ocean-100 text-ocean-600 dark:bg-ocean-900/40 dark:text-ocean-300">
          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-semibold leading-tight">{t('wb.report.title')}</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t('wb.report.intro')}</p>
      </div>

      {phase === 'form' && (
        <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <label className="block text-sm font-medium">
            {t('wb.report.category')}
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ReportCategory)}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {REPORT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {t(`wb.cat.${cat}`)}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm font-medium">
            {t('wb.report.body')}
            <textarea
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                setSubmitError(null);
              }}
              rows={6}
              placeholder={t('wb.report.bodyHint')}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{t('wb.report.bodyHint')}</span>
          </label>

          {submitError && (
            <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-sm text-danger-700 dark:bg-danger-900/40 dark:text-danger-300">
              {submitError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ocean-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? t('wb.report.sending') : t('wb.report.submit')}
          </button>

          <p className="text-center text-xs text-slate-500 dark:text-slate-400">{t('wb.report.privacy')}</p>
        </form>
      )}

      {phase === 'code' && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-100 text-success-600 dark:bg-success-900/40 dark:text-success-300">
            <Check className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-semibold">{t('wb.report.codeTitle')}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('wb.report.codeHint')}</p>
          <code className="block break-all rounded-md border border-slate-300 bg-slate-50 p-4 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
            {trackingCode}
          </code>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(trackingCode).then(() => {
                setCodeCopied(true);
                setTimeout(() => setCodeCopied(false), 2000);
              });
            }}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {codeCopied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            {codeCopied ? t('wb.onboard.copied') : t('wb.report.copyCode')}
          </button>
          <div className="flex flex-col gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setCheckCode(trackingCode);
                setPhase('check');
              }}
              className="w-full rounded-md bg-ocean-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ocean-700"
            >
              {t('wb.report.checkSubmit')}
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            >
              {t('wb.report.newReport')}
            </button>
          </div>
        </div>
      )}

      {phase === 'check' && (
        <form onSubmit={handleCheck} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-semibold">{t('wb.report.checkTitle')}</h2>
          <label className="block text-sm font-medium">
            <span className="sr-only">{t('wb.report.codePlaceholder')}</span>
            <input
              value={checkCode}
              onChange={(e) => {
                setCheckCode(e.target.value);
                setCheckError(null);
              }}
              placeholder={t('wb.report.codePlaceholder')}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
          {checkError && (
            <p role="alert" className="rounded-md bg-danger-50 px-3 py-2 text-sm text-danger-700 dark:bg-danger-900/40 dark:text-danger-300">
              {checkError}
            </p>
          )}
          <button
            type="submit"
            disabled={checking || !checkCode.trim()}
            className="w-full rounded-md bg-ocean-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ocean-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {checking ? t('common.loading') : t('wb.report.checkSubmit')}
          </button>
        </form>
      )}

      {phase === 'thread' && thread && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">{t('wb.report.checkTitle')}</h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {t(`wb.status.${thread.status}`)}
              </span>
            </div>

            <div className="space-y-3">
              {thread.messages.length === 0 && (
                <p className="py-4 text-center text-sm text-slate-500 dark:text-slate-400">{t('wb.report.noReplies')}</p>
              )}
              {thread.messages.map((message, index) => (
                <EmployeeMessageBubble key={index} message={message} t={t} />
              ))}
            </div>
          </div>

          <form onSubmit={handleReply} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <label className="block text-sm font-medium">
              <span className="sr-only">{t('wb.report.replyPlaceholder')}</span>
              <textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                rows={3}
                placeholder={t('wb.report.replyPlaceholder')}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={resetForm}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {t('wb.report.newReport')}
              </button>
              <button
                type="submit"
                disabled={sendingReply || !replyText.trim()}
                className="rounded-md bg-ocean-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ocean-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {sendingReply ? t('common.loading') : t('common.submit')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function EmployeeMessageBubble({ message, t }: { message: ReportMessage; t: (key: never) => string }) {
  const isReporter = message.sender === 'reporter';
  return (
    <div className={`flex ${isReporter ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[80%] rounded-lg px-4 py-2.5 text-sm ${
          isReporter
            ? 'bg-ocean-600 text-white'
            : 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
        }`}
      >
        <p className="mb-1 text-xs font-medium opacity-80">
          {isReporter ? t('wb.report.you' as never) : t('wb.report.admin' as never)}
        </p>
        <p className="whitespace-pre-wrap break-words">{message.body}</p>
        <p className="mt-1 text-xs opacity-60">{new Date(message.created_at).toLocaleString()}</p>
      </div>
    </div>
  );
}
