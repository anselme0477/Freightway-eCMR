import { useI18n } from '../../i18n/I18nProvider';
import { formatTimestamp } from '../ecmr/format';
import { ROLE_LABEL_KEY } from '../ecmr/signatures';
import type { FieldNote } from '../ecmr/types';

type EcmrFieldNotesProps = {
  notes: FieldNote[];
};

export function EcmrFieldNotes({ notes }: EcmrFieldNotesProps) {
  const { t } = useI18n();

  if (notes.length === 0) {
    return <p className="text-sm text-slate-600 dark:text-slate-400">{t('dash.notes.empty')}</p>;
  }

  return (
    <ol className="space-y-4">
      {notes.map((note) => (
        <li key={note.id} className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {note.stage === 'submission'
                ? t('fieldNote.stage.pickup')
                : t('fieldNote.stage.sign', { role: t(ROLE_LABEL_KEY[note.stage]) })}
            </span>
            <time dateTime={note.at} className="font-mono text-xs text-slate-600 dark:text-slate-400">
              {formatTimestamp(note.at)}
            </time>
          </div>
          {note.text && <p className="whitespace-pre-wrap break-words text-sm text-slate-800 dark:text-slate-200">{note.text}</p>}
          {note.photos.length > 0 && (
            <ul className="grid grid-cols-3 gap-2">
              {note.photos.map((src, index) => (
                <li key={index}>
                  <img
                    src={src}
                    alt={t('fieldNote.photoAlt', { n: index + 1 })}
                    className="aspect-square w-full rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                  />
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}
