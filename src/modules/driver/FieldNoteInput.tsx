import { useState, type ChangeEvent, type Dispatch, type SetStateAction } from 'react';
import { Camera, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import { FIELD_NOTE_MAX_CHARS, FIELD_NOTE_MAX_PHOTOS, type FieldNoteDraft } from '../ecmr/fieldNotes';
import { compressPhoto } from '../ecmr/photoCompression';

type FieldNoteInputProps = {
  onChange: Dispatch<SetStateAction<FieldNoteDraft>>;
  draft: FieldNoteDraft;
};

const textareaClass =
  'mt-2 w-full resize-y rounded-lg border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500';

export function FieldNoteInput({ onChange, draft }: FieldNoteInputProps) {
  const { t } = useI18n();
  const [processing, setProcessing] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const remaining = FIELD_NOTE_MAX_PHOTOS - draft.photos.length;

  const handlePhotoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).slice(0, remaining);
    event.target.value = '';
    if (files.length === 0) return;

    setProcessing(true);
    setPhotoError(false);
    const results = await Promise.allSettled(files.map(compressPhoto));
    const photos = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
    setPhotoError(photos.length < files.length);
    setProcessing(false);
    if (photos.length === 0) return;

    onChange((current) => ({
      ...current,
      photos: [...current.photos, ...photos].slice(0, FIELD_NOTE_MAX_PHOTOS),
    }));
  };

  const removePhoto = (index: number) => {
    onChange((current) => ({ ...current, photos: current.photos.filter((_, position) => position !== index) }));
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="text-base font-semibold text-slate-800 dark:text-slate-200">{t('fieldNote.title')}</p>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t('fieldNote.hint', { n: FIELD_NOTE_MAX_PHOTOS })}</p>
      </div>

      <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
        <span className="sr-only">{t('fieldNote.title')}</span>
        <textarea
          className={`${textareaClass} min-h-[88px]`}
          value={draft.text}
          maxLength={FIELD_NOTE_MAX_CHARS}
          placeholder={t('fieldNote.placeholder')}
          onChange={(event) => {
            const text = event.target.value;
            onChange((current) => ({ ...current, text }));
          }}
        />
      </label>

      {draft.photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {draft.photos.map((src, index) => (
            <li key={index} className="relative">
              <img
                src={src}
                alt={t('fieldNote.photoAlt', { n: index + 1 })}
                className="aspect-square w-full rounded-lg border border-slate-200 object-cover dark:border-slate-700"
              />
              <button
                type="button"
                onClick={() => removePhoto(index)}
                aria-label={t('fieldNote.remove')}
                className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-white shadow-md transition-colors hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-ocean-500"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {remaining > 0 ? (
        <label
          aria-busy={processing}
          className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-base font-semibold text-ocean-700 transition-colors hover:border-ocean-500 hover:bg-ocean-50 focus-within:ring-2 focus-within:ring-ocean-500 dark:border-slate-600 dark:bg-slate-800/50 dark:text-ocean-400 dark:hover:border-ocean-400"
        >
          <Camera className="h-5 w-5" aria-hidden="true" />
          {processing ? t('fieldNote.processing') : t('fieldNote.addPhoto')}
          <input
            type="file"
            accept="image/*"
            multiple
            capture="environment"
            disabled={processing}
            className="sr-only"
            onChange={handlePhotoChange}
          />
        </label>
      ) : (
        <p className="text-center text-sm text-slate-600 dark:text-slate-400">{t('fieldNote.limit', { n: FIELD_NOTE_MAX_PHOTOS })}</p>
      )}

      {photoError && (
        <p role="alert" className="rounded-lg bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700 dark:bg-danger-900/40 dark:text-danger-300">
          {t('fieldNote.photoError')}
        </p>
      )}
    </div>
  );
}
