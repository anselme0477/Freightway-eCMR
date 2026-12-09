import { useId, useState } from 'react';
import { Languages } from 'lucide-react';
import { LANGUAGE_OPTIONS, useI18n, type LangCode } from '../i18n/I18nProvider';

export function LanguagePicker() {
  const { t, lang, setLang } = useI18n();
  const selectId = useId();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={selectId}
        aria-label={t('lang.pickerLabel')}
        onClick={() => setOpen((value) => !value)}
        className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-ocean-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        <Languages className="h-4 w-4" aria-hidden="true" />
      </button>
      {open && (
        <>
          <button
            type="button"
            aria-label={t('common.close')}
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 z-50 mt-2 max-h-64 w-44 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
            {LANGUAGE_OPTIONS.map((option) => (
              <button
                key={option.code}
                type="button"
                id={option.code === lang ? selectId : undefined}
                onClick={() => {
                  setLang(option.code as LangCode);
                  setOpen(false);
                }}
                className={`block w-full px-3 py-2 text-left text-sm ${
                  option.code === lang
                    ? 'bg-ocean-50 font-semibold text-ocean-800 dark:bg-ocean-950/50 dark:text-ocean-200'
                    : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}