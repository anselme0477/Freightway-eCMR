import type { ReactNode } from 'react';
import { LANGUAGE_OPTIONS, useI18n, type LangCode } from '../../i18n/I18nProvider';

type PublicShellProps = {
  children: ReactNode;
  title: string;
};

export function PublicShell({ children, title }: PublicShellProps) {
  const { t, lang, setLang } = useI18n();
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ocean-700 dark:text-ocean-300">{t('app.name')}</p>
            <h1 className="text-lg font-semibold text-slate-900 dark:text-white">{title}</h1>
          </div>
          <select
            aria-label={t('lang.label')}
            value={lang}
            onChange={(e) => setLang(e.target.value as LangCode)}
            className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {LANGUAGE_OPTIONS.map((option) => (
              <option key={option.code} value={option.code}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </header>
      <main className="mx-auto max-w-lg px-4 py-8">{children}</main>
    </div>
  );
}