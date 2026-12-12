import type { AppRole } from './useTenant';

/** Office operations: dispatch planners and company admins. */
export function canUseDispatch(role: AppRole | null): boolean {
  return role === 'admin' || role === 'dispatch';
}

/** Company administration: team roles, billing, integrations, archive. */
export function canUseAdminDashboard(role: AppRole | null): boolean {
  return role === 'admin';
}

/** Driver roster in Team (invite, PIN reset, revoke drivers). */
export function canManageDriverRoster(role: AppRole | null): boolean {
  return canUseDispatch(role);
}