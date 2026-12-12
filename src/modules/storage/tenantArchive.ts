import { supabase } from '../../lib/supabase';

export type ArchiveMode = 'legacy_public' | 'gdpr_staging' | 'webhook' | 'manual';

export type TenantArchiveSettings = {
  archiveMode: ArchiveMode;
  stagingTtlHours: number;
  metadataRetentionYears: number;
  webhookUrl: string | null;
  hasWebhookSecret: boolean;
};

export function normalizeArchiveMode(mode: ArchiveMode | string | undefined): ArchiveMode {
  if (mode === 'webhook' || mode === 'manual' || mode === 'gdpr_staging') return mode;
  return 'gdpr_staging';
}

function parseSettings(row: Record<string, unknown>): TenantArchiveSettings {
  const mode = row.archive_mode;
  const archiveMode = normalizeArchiveMode(typeof mode === 'string' ? mode : undefined);
  return {
    archiveMode,
    stagingTtlHours: typeof row.staging_ttl_hours === 'number' ? row.staging_ttl_hours : 48,
    metadataRetentionYears: typeof row.metadata_retention_years === 'number' ? row.metadata_retention_years : 10,
    webhookUrl: typeof row.webhook_url === 'string' ? row.webhook_url : null,
    hasWebhookSecret: row.has_webhook_secret === true,
  };
}

export async function fetchTenantArchiveSettings(): Promise<TenantArchiveSettings> {
  const { data, error } = await supabase.rpc('get_tenant_archive_settings');
  if (error) {
    return {
      archiveMode: 'gdpr_staging',
      stagingTtlHours: 48,
      metadataRetentionYears: 10,
      webhookUrl: null,
      hasWebhookSecret: false,
    };
  }
  return parseSettings((data ?? {}) as Record<string, unknown>);
}

export async function saveTenantArchiveSettings(input: {
  archiveMode: ArchiveMode;
  webhookUrl?: string;
  webhookSecret?: string;
  stagingTtlHours?: number;
}): Promise<TenantArchiveSettings> {
  const { data, error } = await supabase.rpc('save_tenant_archive_settings', {
    p_mode: input.archiveMode,
    p_webhook_url: input.webhookUrl ?? null,
    p_webhook_secret: input.webhookSecret ?? null,
    p_staging_ttl_hours: input.stagingTtlHours ?? null,
  });
  if (error) throw error;
  return parseSettings((data ?? {}) as Record<string, unknown>);
}

export function usesGdprStaging(mode: ArchiveMode): boolean {
  return (
    mode === 'gdpr_staging' ||
    mode === 'webhook' ||
    mode === 'manual' ||
    mode === 'legacy_public'
  );
}