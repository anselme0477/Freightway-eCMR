import { type FormEvent, useState } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../i18n/I18nProvider';
import { FREIGHTWAY_SUPPORT_EMAIL } from '../lib/supportEmail';

type ContactUsModalProps = {
  open: boolean;
  onClose: () => void;
};

export function ContactUsModal({ open, onClose }: ContactUsModalProps) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  if (!open) return null;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const subject = `${t('contact.subjectPrefix')}${name.trim() || 'FreightWay'}`;
    const body = [name.trim() && `Name: ${name.trim()}`, email.trim() && `Email: ${email.trim()}`, '', message.trim()].filter(Boolean).join('\n');
    window.location.href = `mailto:${FREIGHTWAY_SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center" role="presentation">
      <button
        type="button"
        aria-label={t('contact.cancel')}
        className="absolute inset-0 bg-slate-900/50 dark:bg-black/60"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-dialog-title"
        className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <p id="contact-dialog-title" className="pr-8 text-lg font-semibold text-slate-900 dark:text-white">
          {t('contact.title')}
        </p>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t('contact.subtitle', { email: FREIGHTWAY_SUPPORT_EMAIL })}</p>
        <form className="mt-4 space-y-3" onSubmit={onSubmit}>
          <Field label={t('contact.name')} value={name} onChange={setName} id="contact-name" />
          <Field label={t('contact.email')} value={email} onChange={setEmail} id="contact-email" type="email" required />
          <div>
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300" htmlFor="contact-message">
              {t('contact.message')}
            </label>
            <textarea
              id="contact-message"
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="submit"
              className="rounded-lg bg-ocean-600 px-4 py-2 text-sm font-semibold text-white hover:bg-ocean-700"
            >
              {t('contact.send')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {t('contact.cancel')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  id,
  type = 'text',
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  id: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="text-xs font-medium text-slate-700 dark:text-slate-300" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
      />
    </div>
  );
}