import { effectiveStatus, statusView } from '@/features/invitations/mappers';
import { invitationView } from '@/features/matching/mappers';
import { buildCalendarEvent } from '@/lib/calendar';
import { mapsUrl } from '@/lib/maps';

import { shift, upcomingShift } from '../__fixtures__';
import { mapShiftError } from '../errors';
import { hasNotStarted, isLateCancellation, missingCount, pastShiftLabel, pluralForm } from '../mappers';
import { cancelShiftSchema, shiftListSchema, upcomingShiftListSchema } from '../schemas';

describe('shift mappers', () => {
  it('labels past shifts', () => {
    expect(pastShiftLabel(shift({ status: 'accepted', phase: 'ended' }))).toBe('finished');
    expect(pastShiftLabel(shift({ status: 'worker_cancelled' }))).toBe('cancelledByYou');
    expect(pastShiftLabel(shift({ status: 'company_cancelled' }))).toBe('cancelledByCompany');
    expect(pastShiftLabel(shift({ status: 'cancelled' }))).toBe('requestCancelled');
  });

  it('counts the missing places of open and filled requests only', () => {
    const base = { headcount: 3, accepted_count: 1 };
    expect(missingCount({ ...base, status: 'open' })).toBe(2);
    expect(missingCount({ ...base, status: 'filled' })).toBe(2);
    expect(missingCount({ ...base, status: 'cancelled' })).toBe(0);
    expect(missingCount({ ...base, status: 'expired' })).toBe(0);
    // The headcount is a target, not a limit.
    expect(missingCount({ headcount: 1, accepted_count: 2, status: 'open' })).toBe(0);
  });

  it('knows whether a shift has started and whether cancelling is late', () => {
    const now = new Date('2030-03-05T12:00:00Z');
    expect(hasNotStarted('2030-03-05T12:00:01Z', now)).toBe(true);
    expect(hasNotStarted('2030-03-05T12:00:00Z', now)).toBe(false);
    expect(isLateCancellation('2030-03-06T11:59:00Z', now)).toBe(true);
    expect(isLateCancellation('2030-03-06T12:00:00Z', now)).toBe(false);
  });

  it.each([
    [1, 'one'], [2, 'few'], [4, 'few'], [5, 'many'], [12, 'many'], [21, 'many'], [22, 'few'], [112, 'many'],
  ])('uses the Polish plural form for %i', (count, form) => {
    expect(pluralForm(count)).toBe(form);
  });
});

describe('cancelled statuses', () => {
  it.each(['worker_cancelled', 'company_cancelled'] as const)('%s: banner, no contacts, no actions', (status) => {
    expect(effectiveStatus({ status, expires_at: '2000-01-01T00:00:00Z' })).toBe(status);
    expect(statusView(status)).toMatchObject({ banner: status, showContact: false, canRespond: false });
    expect(invitationView({ status, initiated_by: 'company' })).toMatchObject({
      showContact: false,
      canWithdraw: false,
      showExpires: false,
    });
  });
});

describe('shift schemas', () => {
  it('parses the two lists', () => {
    expect(shiftListSchema.parse([shift()])).toHaveLength(1);
    expect(upcomingShiftListSchema.parse([upcomingShift()])).toHaveLength(1);
    expect(shiftListSchema.safeParse([{ ...shift(), phase: 'soon' }]).success).toBe(false);
  });

  it('never keeps a note or a phone number from the server', () => {
    const [parsed] = shiftListSchema.parse([{ ...shift(), note: 'secret' }]);
    expect(parsed).not.toHaveProperty('note');
    const [company] = upcomingShiftListSchema.parse([
      { ...upcomingShift(), accepted: [{ match_id: 'm', worker_id: 'w', first_name: 'A', phone: '+48500100200' }] },
    ]);
    expect(company.accepted[0]).not.toHaveProperty('phone');
  });

  it('accepts only the reasons of the side that cancels, and a note up to 300 characters', () => {
    expect(cancelShiftSchema('worker').safeParse({ reason: 'sick', note: '' }).success).toBe(true);
    expect(cancelShiftSchema('worker').safeParse({ reason: 'plans_changed', note: '' }).success).toBe(false);
    expect(cancelShiftSchema('company').safeParse({ reason: 'sick', note: '' }).success).toBe(false);
    expect(cancelShiftSchema('company').safeParse({ reason: null, note: '' }).success).toBe(false);
    expect(cancelShiftSchema('worker').safeParse({ reason: 'other', note: 'x'.repeat(301) }).success).toBe(false);
  });
});

describe('shift errors', () => {
  it('maps the backend codes', () => {
    expect(mapShiftError({ message: 'not_accepted' })).toEqual({ key: 'cancel.errors.notAccepted', gone: true });
    expect(mapShiftError({ message: 'shift_not_active' })).toEqual({ key: 'cancel.errors.shiftNotActive', gone: true });
    expect(mapShiftError({ message: 'match_not_found' })).toEqual({ key: 'cancel.errors.notFound', gone: true });
    expect(mapShiftError({ message: 'note_too_long' })).toEqual({ key: 'cancel.errors.noteTooLong' });
    expect(mapShiftError({ message: 'not_authenticated' }).signOut).toBe(true);
    expect(mapShiftError({ message: 'Network request failed' }).key).toBe('common.errors.network');
  });
});

describe('calendar and maps', () => {
  const input = { title: 'Kelner · Firma A', startsAt: '2030-03-05T15:00:00Z', location: 'ul. Długa 1', notes: 'n' };

  it('uses the end of the shift', () => {
    const event = buildCalendarEvent({ ...input, endsAt: '2030-03-05T20:00:00Z' });
    expect(event.startDate.toISOString()).toBe('2030-03-05T15:00:00.000Z');
    expect(event.endDate.toISOString()).toBe('2030-03-05T20:00:00.000Z');
    expect(event).toMatchObject({ title: 'Kelner · Firma A', location: 'ul. Długa 1', notes: 'n' });
  });

  it('gives a shift without an end 8 hours', () => {
    expect(buildCalendarEvent({ ...input, endsAt: null }).endDate.toISOString()).toBe('2030-03-05T23:00:00.000Z');
  });

  it('encodes the address in the maps link', () => {
    expect(mapsUrl('ul. Długa 1/2 & 3, Kraków')).toBe(
      'https://www.google.com/maps/search/?api=1&query=ul.%20D%C5%82uga%201%2F2%20%26%203%2C%20Krak%C3%B3w',
    );
  });
});
