import { supabase } from './supabase';
import type { AppRole } from './useTenant';

export type OfficeInviteRow = {
  inviteId: string;
  email: string;
  role: 'dispatch' | 'admin';
  status: 'pending' | 'accepted' | 'canceled';
  createdAt: string;
  acceptedAt: string | null;
};

export type TenantMemberRow = {
  userId: string;
  email: string;
  role: AppRole;
  status: 'active' | 'revoked';
  joinedAt: string;
  revokedAt: string | null;
};

export type DriverInviteRow = {
  inviteId: string;
  email: string;
  displayName: string;
  status: 'pending' | 'accepted' | 'canceled';
  createdAt: string;
  acceptedAt: string | null;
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

export async function addDriverInvite(email: string, displayName: string): Promise<void> {
  const { error } = await supabase.rpc('admin_add_driver_invite', {
    p_email: email.trim(),
    p_display_name: displayName.trim(),
  });
  if (error) throw error;
}

export async function importDriverInvites(rows: { email: string; display_name: string }[]): Promise<number> {
  const { data, error } = await supabase.rpc('admin_import_driver_invites', { p_rows: rows });
  if (error) throw error;
  return typeof data === 'number' ? data : 0;
}

export async function cancelDriverInvite(inviteId: string): Promise<void> {
  const { error } = await supabase.rpc('admin_cancel_driver_invite', { p_invite_id: inviteId });
  if (error) throw error;
}

export async function tryAcceptOfficeInvite(): Promise<string | null> {
  const { data, error } = await supabase.rpc('try_accept_office_invite');
  if (error) throw error;
  return typeof data === 'string' ? data : null;
}

export async function addOfficeInvite(email: string, role: 'dispatch' | 'admin'): Promise<void> {
  const { error } = await supabase.rpc('admin_add_office_invite', {
    p_email: email.trim(),
    p_role: role,
  });
  if (error) throw error;
}

export async function cancelOfficeInvite(inviteId: string): Promise<void> {
  const { error } = await supabase.rpc('admin_cancel_office_invite', { p_invite_id: inviteId });
  if (error) throw error;
}

export async function listOfficeInvites(): Promise<OfficeInviteRow[]> {
  const { data, error } = await supabase.rpc('list_office_invites');
  if (error) throw error;
  const rows = Array.isArray(data) ? data : [];
  return rows
    .map((row) => {
      if (typeof row !== 'object' || row === null) return null;
      const entry = row as Record<string, unknown>;
      if (
        typeof entry.invite_id !== 'string' ||
        typeof entry.email !== 'string' ||
        typeof entry.role !== 'string' ||
        typeof entry.status !== 'string'
      ) {
        return null;
      }
      const inviteRole = entry.role === 'admin' ? 'admin' : 'dispatch';
      return {
        inviteId: entry.invite_id,
        email: entry.email,
        role: inviteRole,
        status: entry.status as OfficeInviteRow['status'],
        createdAt: typeof entry.created_at === 'string' ? entry.created_at : '',
        acceptedAt: typeof entry.accepted_at === 'string' ? entry.accepted_at : null,
      };
    })
    .filter((row): row is OfficeInviteRow => row !== null);
}

export async function setMemberRole(userId: string, role: AppRole): Promise<void> {
  const { error } = await supabase.rpc('admin_set_member_role', {
    p_user_id: userId,
    p_role: role,
  });
  if (error) throw error;
}

export async function listDriverInvites(): Promise<DriverInviteRow[]> {
  const { data, error } = await supabase.rpc('list_driver_invites');
  if (error) throw error;
  const rows = Array.isArray(data) ? data : [];
  return rows
    .map((row) => {
      if (typeof row !== 'object' || row === null) return null;
      const entry = row as Record<string, unknown>;
      if (
        typeof entry.invite_id !== 'string' ||
        typeof entry.email !== 'string' ||
        typeof entry.display_name !== 'string' ||
        typeof entry.status !== 'string'
      ) {
        return null;
      }
      return {
        inviteId: entry.invite_id,
        email: entry.email,
        displayName: entry.display_name,
        status: entry.status as DriverInviteRow['status'],
        createdAt: typeof entry.created_at === 'string' ? entry.created_at : '',
        acceptedAt: typeof entry.accepted_at === 'string' ? entry.accepted_at : null,
      };
    })
    .filter((row): row is DriverInviteRow => row !== null);
}