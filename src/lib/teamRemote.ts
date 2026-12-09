import { supabase } from './supabase';
import type { AppRole } from './useTenant';

export type TenantMemberRow = {
  userId: string;
  email: string;
  role: AppRole;
  status: 'active' | 'revoked';
  joinedAt: string;
  revokedAt: string | null;
};

export async function rotateDriverJoinCode(): Promise<string> {
  const { data, error } = await supabase.rpc('rotate_driver_join_code');
  if (error) throw error;
  if (typeof data !== 'string' || !data) throw new Error('Unexpected join code response');
  return data;
}

export async function acceptJoinCode(code: string): Promise<void> {
  const { error } = await supabase.rpc('accept_join_code', { p_code: code.trim() });
  if (error) throw error;
}

export async function listTenantMembers(): Promise<TenantMemberRow[]> {
  const { data, error } = await supabase.rpc('list_tenant_members');
  if (error) throw error;
  const rows = Array.isArray(data) ? data : [];
  return rows
    .map((row) => {
      if (typeof row !== 'object' || row === null) return null;
      const entry = row as Record<string, unknown>;
      if (
        typeof entry.user_id !== 'string' ||
        typeof entry.email !== 'string' ||
        typeof entry.role !== 'string' ||
        typeof entry.status !== 'string'
      ) {
        return null;
      }
      return {
        userId: entry.user_id,
        email: entry.email,
        role: entry.role as AppRole,
        status: entry.status as 'active' | 'revoked',
        joinedAt: typeof entry.joined_at === 'string' ? entry.joined_at : '',
        revokedAt: typeof entry.revoked_at === 'string' ? entry.revoked_at : null,
      };
    })
    .filter((row): row is TenantMemberRow => row !== null);
}

export async function revokeTenantMember(userId: string): Promise<void> {
  const { error } = await supabase.rpc('revoke_tenant_member', { p_user_id: userId });
  if (error) throw error;
}

export async function adminResetDriverPin(userId: string): Promise<void> {
  const { error } = await supabase.rpc('admin_reset_driver_pin', { p_user_id: userId });
  if (error) throw error;
}