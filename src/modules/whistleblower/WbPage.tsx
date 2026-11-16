import { useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { WbInbox } from './WbInbox';
import { WbSetup } from './WbSetup';

type WbTab = 'inbox' | 'setup';

export function WbPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState<WbTab>('setup');
  const [adminKey, setAdminKey] = useState<string | null>(null);

  const handleUnlocked = (key: string) => {
    setAdminKey(key);
    setTab('inbox');
  };

  const handleLock = () => {
    setAdminKey(null);
    setTab('setup');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold leading-tight sm:text-3xl">{t('wb.title')}</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t('wb.subtitle')}</p>
      </div>

      <div className="flex gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-800/50">
        <button
          type="button"
          onClick={() => setTab('inbox')}
          className={`flex-1 rounded-md px-4 py-2 text-sm font-medium transition-colors ${
            tab === 'inbox'
              ? 'bg-white text-ocean-700 shadow-sm dark:bg-slate-900 dark:text-ocean-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          {t('wb.tab.inbox')}
        </button>
        <button
          type="button"
          onClick={() => setTab('setup')}
          className={`flex-1 rounded-md px-4 py-2 text-sm font-medium transition-colors ${
            tab === 'setup'
              ? 'bg-white text-ocean-700 shadow-sm dark:bg-slate-900 dark:text-ocean-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          {t('wb.tab.setup')}
        </button>
      </div>

      {tab === 'inbox' && adminKey && <WbInbox adminKey={adminKey} onLock={handleLock} />}
      {tab === 'inbox' && !adminKey && (
        <div className="mx-auto max-w-md">
          <WbSetup onUnlocked={handleUnlocked} />
        </div>
      )}
      {tab === 'setup' && <WbSetup onUnlocked={handleUnlocked} />}
    </div>
  );
}
