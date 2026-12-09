import type { Plan } from './planConfig';

export type WorkspaceBilling = {
  plan: Plan;
  billingStatus: string;
  trialEndsAt: string | null;
};

/** Trial and paid active workspaces get full driver ops (add, import, assign). */
export function isWorkspaceUsable({ plan, billingStatus, trialEndsAt }: WorkspaceBilling): boolean {
  if (billingStatus === 'canceled') {
    return false;
  }
  if (plan === 'trial' || billingStatus === 'trialing') {
    if (!trialEndsAt) {
      return true;
    }
    return new Date(trialEndsAt).getTime() > Date.now();
  }
  return billingStatus === 'active' || billingStatus === 'past_due';
}

export function isTrialPlan({ plan, billingStatus }: WorkspaceBilling): boolean {
  return plan === 'trial' || billingStatus === 'trialing';
}