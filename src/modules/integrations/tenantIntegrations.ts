import { supabase } from '../../lib/supabase';

export type TenantIntegrationSettings = {
  calendarEnabled: boolean;
  defaultEventMinutes: number;
  timezone: string;
};

export async function fetchTenantIntegrationSettings(): Promise<TenantIntegrationSettings> {
  const { data, error } = await supabase.rpc('get_tenant_integration_settings');
  if (error) {
    return { calendarEnabled: false, defaultEventMinutes: 120, timezone: 'Europe/Brussels' };
  }
  const row = (data ?? {}) as Record<string, unknown>;
  return {
    calendarEnabled: row.calendar_enabled === true,
    defaultEventMinutes:
      typeof row.default_event_minutes === 'number' ? row.default_event_minutes : Number(row.default_event_minutes ?? 120),
    timezone: typeof row.timezone === 'string' ? row.timezone : 'Europe/Brussels',
  };
}

export async function saveTenantIntegrationSettings(input: TenantIntegrationSettings): Promise<TenantIntegrationSettings> {
  const { data, error } = await supabase.rpc('save_tenant_integration_settings', {
    p_calendar_enabled: input.calendarEnabled,
    p_default_event_minutes: input.defaultEventMinutes,
    p_timezone: input.timezone,
  });
  if (error) throw error;
  const row = (data ?? {}) as Record<string, unknown>;
  return {
    calendarEnabled: row.calendar_enabled === true,
    defaultEventMinutes:
      typeof row.default_event_minutes === 'number' ? row.default_event_minutes : Number(row.default_event_minutes ?? 120),
    timezone: typeof row.timezone === 'string' ? row.timezone : 'Europe/Brussels',
  };
}