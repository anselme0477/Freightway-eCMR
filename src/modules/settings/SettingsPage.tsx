import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { canUseAdminDashboard } from '../../lib/appRoles';
import { useTenant } from '../../lib/useTenant';
import { ArchiveSettingsPage } from './ArchiveSettingsPage';
import { BillingSettingsPage } from './BillingSettingsPage';
import { IntegrationsSettingsPage } from './IntegrationsSettingsPage';
import { TeamSettingsPage } from './TeamSettingsPage';

type SettingsTab = 'archive' | 'billing' | 'integrations' | 'team';

function parseSettingsTabFromHash(): SettingsTab | null {
  const hash = window.location.hash.replace(/^#/, '');
  const query = hash.includes('?') ? hash.split('?')[1] ?? '' : '';
  const tab = new URLSearchParams(query).get('tab');
  if (tab === 'archive' || tab === 'billing' || tab === 'integrations' || tab === 'team') return tab;
  return null;
}

export function SettingsPage() {
  const { t } = useI18n();
  const { role } = useTenant();
  const isAdmin = canUseAdminDashboard(role);
  const [tab, setTab] = useState<SettingsTab>(() => {
    const fromHash = parseSettingsTabFromHash();
    if (fromHash === 'team') return 'team';
    if (fromHash && isAdmin) return fromHash;
    return isAdmin ? 'archive' : 'team';
  });

  useEffect(() => {
    const fromHash = parseSettingsTabFromHash();
    if (!fromHash) return;
    if (fromHash === 'team' || isAdmin) setTab(fromHash);
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin && tab !== 'team') {
      setTab('team');
    }
  }, [isAdmin, tab]);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <nav className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800">
        {isAdmin && (
          <>
            <TabButton active={tab === 'archive'} onClick={() => setTab('archive')} label={t('archive.settings.nav')} />
            <TabButton active={tab === 'billing'} onClick={() => setTab('billing')} label={t('billing.settings.nav')} />
            <TabButton
              active={tab === 'integrations'}
              onClick={() => setTab('integrations')}
              label={t('integrations.settings.nav')}
            />
          </>
        )}
        <TabButton active={tab === 'team'} onClick={() => setTab('team')} label={t('team.settings.nav')} />
      </nav>
      {isAdmin && tab === 'archive' && <ArchiveSettingsPage />}
      {isAdmin && tab === 'billing' && <BillingSettingsPage />}
      {isAdmin && tab === 'integrations' && <IntegrationsSettingsPage />}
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