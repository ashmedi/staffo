import type { MyRequest } from '@/features/requests/schemas';

import type { Shift } from './schemas';

const DAY_MS = 24 * 60 * 60 * 1000;

export type PastShiftLabel = 'finished' | 'cancelledByYou' | 'cancelledByCompany' | 'requestCancelled';

/** The status label of a card on the worker's "Past" list (spec 11, section 5). */
export function pastShiftLabel(shift: Pick<Shift, 'status'>): PastShiftLabel {
  switch (shift.status) {
    case 'worker_cancelled':
      return 'cancelledByYou';
    case 'company_cancelled':
      return 'cancelledByCompany';
    case 'cancelled':
      return 'requestCancelled';
    default:
      return 'finished';
  }
}

/** Places still to fill ("Brakuje: n"). Only for open and filled requests. */
export function missingCount(request: Pick<MyRequest, 'status' | 'headcount' | 'accepted_count'>): number {
  if (request.status !== 'open' && request.status !== 'filled') return 0;
  return Math.max(request.headcount - request.accepted_count, 0);
}

/** A shift can be cancelled until it starts. */
export const hasNotStarted = (startsAt: string, now: Date = new Date()) => new Date(startsAt).getTime() > now.getTime();

/** Less than 24 hours before the start: the dialog warns about it. */
export const isLateCancellation = (startsAt: string, now: Date = new Date()) =>
  new Date(startsAt).getTime() - now.getTime() < DAY_MS;

/**
 * The plural form for a whole number, by the Polish rules (English texts repeat "many" as "few").
 * Chosen here because `Intl.PluralRules` is not available in every React Native engine.
 */
export function pluralForm(count: number): 'one' | 'few' | 'many' {
  if (count === 1) return 'one';
  const tens = count % 100;
  const units = count % 10;
  return units >= 2 && units <= 4 && (tens < 12 || tens > 14) ? 'few' : 'many';
}
