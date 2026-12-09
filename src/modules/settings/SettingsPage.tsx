import { useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { ArchiveSettingsPage } from './ArchiveSettingsPage';
import { BillingSettingsPage } from './BillingSettingsPage';
import { IntegrationsSettingsPage } from './IntegrationsSettingsPage';
import { TeamSettingsPage } from './TeamSettingsPage';

type SettingsTab = 'archive' | 'billing' | 'integrations' | 'team';

export function SettingsPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState<SettingsTab>('archive');

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <nav className="flex gap-2 border-b border-slate-200 dark:border-slate-800">
        <TabButton active={tab === 'archive'} onClick={() => setTab('archive')} label={t('archive.settings.nav')} />
        <TabButton active={tab === 'billing'} onClick={() => setTab('billing')} label={t('billing.settings.nav')} />
        <TabButton active={tab === 'integrations'} onClick={() => setTab('integrations')} label={t('integrations.settings.nav')} />
        <TabButton active={tab === 'team'} onClick={() => setTab('team')} label={t('team.settings.nav')} />
      </nav>
      {tab === 'archive' && <ArchiveSettingsPage />}
      {tab === 'billing' && <BillingSettingsPage />}
      {tab === 'integrations' && <IntegrationsSettingsPage />}
      {tab === 'team' && <TeamSettingsPage />}
    </div>
  );
}

function TabButton({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${
        active
          ? 'border-ocean-600 text-ocean-700 dark:text-ocean-300'
          : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
      }`}
    >
      {label}
    </button>
  );
}