import { type FormEvent, type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import { GripHorizontal, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nProvider';
import { FREIGHTWAY_SUPPORT_EMAIL } from '../lib/supportEmail';

type ContactUsModalProps = {
  open: boolean;
  onClose: () => void;
};

type DragState = { x: number; y: number };

export function ContactUsModal({ open, onClose }: ContactUsModalProps) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [drag, setDrag] = useState<DragState>({ x: 0, y: 0 });
  const dragSession = useRef<{ pointerId: number; startX: number; startY: number; originX: number; originY: number } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) setDrag({ x: 0, y: 0 });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const subject = `${t('contact.subjectPrefix')}${name.trim() || 'FreightWay'}`;
    const body = [name.trim() && `Name: ${name.trim()}`, email.trim() && `Email: ${email.trim()}`, '', message.trim()].filter(Boolean).join('\n');
    window.location.href = `mailto:${FREIGHTWAY_SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    onClose();
  };

  const clampDrag = (next: DragState): DragState => {
    const el = panelRef.current;
    if (!el) return next;
    const rect = el.getBoundingClientRect();
    const margin = 8;
    const maxX = Math.max(0, (window.innerWidth - rect.width) / 2 - margin);
    const maxY = Math.max(0, window.innerHeight - rect.bottom - margin);
    const minY = -Math.max(0, rect.top - margin);
    return {
      x: Math.min(maxX, Math.max(-maxX, next.x)),
      y: Math.min(maxY, Math.max(minY, next.y)),
    };
  };

  const onDragStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    dragSession.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: drag.x,
      originY: drag.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onDragMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const session = dragSession.current;
    if (!session || session.pointerId !== event.pointerId) return;
    const next = clampDrag({
      x: session.originX + (event.clientX - session.startX),
      y: session.originY + (event.clientY - session.startY),
    });
    setDrag(next);
  };

  const onDragEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const session = dragSession.current;
    if (!session || session.pointerId !== event.pointerId) return;
    dragSession.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* already released */
    }
  };

  return (
    <div className="fixed inset-0 z-50" role="presentation">
      <button
        type="button"
        aria-label={t('contact.cancel')}
        className="absolute inset-0 bg-slate-900/50 dark:bg-black/60"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-dialog-title"
        className="fixed left-1/2 z-10 flex w-[min(100%-2rem,28rem)] max-h-[min(88dvh,40rem)] flex-col rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 relative"
        style={{
          bottom: 'max(1rem, env(safe-area-inset-bottom, 1rem))',
          transform: `translate(calc(-50% + ${drag.x}px), ${drag.y}px)`,
        }}
      >
        <div
          className="flex cursor-grab touch-none items-center justify-center gap-2 border-b border-slate-200 py-2 active:cursor-grabbing dark:border-slate-700"
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
        >
          <GripHorizontal className="h-5 w-5 text-slate-400 dark:text-slate-500" aria-hidden="true" />
          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">{t('contact.dragHint')}</span>
        </div>
        <div className="overflow-y-auto overscroll-contain p-5 pb-6">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-12 rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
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
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 sm:text-sm"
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
        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 sm:text-sm"
      />
    </div>
  );
}