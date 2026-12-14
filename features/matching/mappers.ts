import type { BadgeTone } from '@/components/ui';

import type { Invitation, InvitationStatus, SearchWorker } from './schemas';

/** What the card shows about availability; the screen turns it into text. */
export type AvailabilityInfo =
  | { kind: 'now' }
  | { kind: 'from'; date: string }
  | { kind: 'days'; days: number[] }
  | { kind: 'unavailable' };

/** Status plus its detail: the start date for `from_date`, the sorted weekdays for `side_jobs`. */
export function availabilityInfo(worker: Pick<SearchWorker, 'status' | 'available_from' | 'weekdays'>): AvailabilityInfo {
  switch (worker.status) {
    case 'now':
      return { kind: 'now' };
    case 'from_date':
      return worker.available_from ? { kind: 'from', date: worker.available_from } : { kind: 'now' };
    case 'side_jobs':
      return { kind: 'days', days: [...new Set(worker.weekdays)].sort((a, b) => a - b) };
    default:
      return { kind: 'unavailable' };
  }
}

/** The worker's minimum hourly rate, or null when it is empty ("to be agreed"). */
export function rateFrom(worker: Pick<SearchWorker, 'rate_min'>): number | null {
  return worker.rate_min === null || worker.rate_min <= 0 ? null : worker.rate_min;
}

/** How many invitations were accepted (the "n" of "Accepted: n of N"). */
export const acceptedCount = (invitations: Pick<Invitation, 'status'>[]) =>
  invitations.filter((i) => i.status === 'accepted').length;

export const invitationTone: Record<InvitationStatus, BadgeTone> = {
  pending: 'warning',
  accepted: 'success',
  declined: 'neutral',
  withdrawn: 'neutral',
  expired: 'neutral',
  worker_cancelled: 'warning',
  company_cancelled: 'neutral',
};

export type InvitationView = {
  tone: BadgeTone;
  showExpires: boolean;
  /** Only a pending invitation sent by the company can be withdrawn. */
  canWithdraw: boolean;
  /** The worker's contact is shown (accepted). */
  showContact: boolean;
};

export function invitationView(invitation: Pick<Invitation, 'status' | 'initiated_by'>): InvitationView {
  return {
    tone: invitationTone[invitation.status],
    showExpires: invitation.status === 'pending',
    canWithdraw: invitation.status === 'pending' && invitation.initiated_by === 'company',
    showContact: invitation.status === 'accepted',
  };
}
