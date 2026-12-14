import type { BadgeTone } from '@/components/ui';

import type { InvitationStatus, MyInvitation } from './schemas';

/** A pending invitation past its expiry is expired, even if the data on screen is a little old. */
export function effectiveStatus(invitation: Pick<MyInvitation, 'status' | 'expires_at'>, now: Date = new Date()): InvitationStatus {
  if (invitation.status === 'pending' && new Date(invitation.expires_at).getTime() < now.getTime()) return 'expired';
  return invitation.status;
}

export const statusTone: Record<InvitationStatus, BadgeTone> = {
  pending: 'warning',
  accepted: 'success',
  declined: 'neutral',
  withdrawn: 'neutral',
  expired: 'neutral',
  cancelled: 'warning',
  worker_cancelled: 'neutral',
  company_cancelled: 'warning',
};

export type StatusView = {
  tone: BadgeTone;
  /** Accept and decline are offered. */
  canRespond: boolean;
  /** The employer's contact is shown. */
  showContact: boolean;
  /** A banner explaining a final status (the i18n key part), or null. */
  banner: Exclude<InvitationStatus, 'pending' | 'accepted'> | null;
};

export function statusView(status: InvitationStatus): StatusView {
  return {
    tone: statusTone[status],
    canRespond: status === 'pending',
    showContact: status === 'accepted',
    banner: status === 'pending' || status === 'accepted' ? null : status,
  };
}

/** Pending: soonest expiry first. History: everything else, newest first. */
export function splitInvitations(list: MyInvitation[], now: Date = new Date()) {
  const pending: MyInvitation[] = [];
  const history: MyInvitation[] = [];
  for (const item of list) (effectiveStatus(item, now) === 'pending' ? pending : history).push(item);
  pending.sort((a, b) => new Date(a.expires_at).getTime() - new Date(b.expires_at).getTime());
  history.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return { pending, history };
}

export const pendingCount = (list: MyInvitation[], now: Date = new Date()) => splitInvitations(list, now).pending.length;
