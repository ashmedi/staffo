import { availabilityText } from '../format';
import { acceptedCount, availabilityInfo, invitationView, rateFrom } from '../mappers';
import { invitation, worker } from '../__fixtures__';

// A stub of `t` that prints the key and its options, so the tests do not depend on translations.
const t = (key: string, options?: Record<string, unknown>) => (options ? `${key} ${JSON.stringify(options)}` : key);

describe('availabilityInfo', () => {
  it('now', () => expect(availabilityInfo(worker({ status: 'now' }))).toEqual({ kind: 'now' }));
  it('from_date carries the date', () => {
    expect(availabilityInfo(worker({ status: 'from_date', available_from: '2026-12-20' }))).toEqual({
      kind: 'from',
      date: '2026-12-20',
    });
  });
  it('side_jobs carries the sorted, unique weekdays', () => {
    expect(availabilityInfo(worker({ status: 'side_jobs', weekdays: [6, 5, 6] }))).toEqual({ kind: 'days', days: [5, 6] });
  });
  it('unavailable', () => expect(availabilityInfo(worker({ status: 'unavailable' }))).toEqual({ kind: 'unavailable' }));
});

describe('availabilityText', () => {
  it('now', () => expect(availabilityText(worker(), t, 'pl')).toBe('matching.card.availableNow'));
  it('from a date', () => {
    const text = availabilityText(worker({ status: 'from_date', available_from: '2026-12-20' }), t, 'pl');
    expect(text).toContain('matching.card.availableFrom');
    expect(text).toMatch(/20/);
  });
  it('weekdays joined with commas', () => {
    expect(availabilityText(worker({ status: 'side_jobs', weekdays: [5, 6] }), t, 'pl')).toBe(
      'matching.card.onDays {"days":"worker.weekdays.short.5, worker.weekdays.short.6"}',
    );
  });
});

describe('rateFrom', () => {
  it('returns the minimum rate', () => expect(rateFrom(worker({ rate_min: 30 }))).toBe(30));
  it('returns null when it is empty', () => {
    expect(rateFrom(worker({ rate_min: null }))).toBeNull();
    expect(rateFrom(worker({ rate_min: 0 }))).toBeNull();
  });
});

describe('acceptedCount', () => {
  it('counts the accepted invitations only', () => {
    const list = [invitation({ status: 'accepted' }), invitation({ status: 'accepted' }), invitation(), invitation({ status: 'declined' })];
    expect(acceptedCount(list)).toBe(2);
    expect(acceptedCount([])).toBe(0);
  });
});

describe('invitationView', () => {
  it('pending from the company: warning badge, expiry and withdraw', () => {
    expect(invitationView(invitation())).toEqual({ tone: 'warning', showExpires: true, canWithdraw: true, showContact: false });
  });
  it('pending from the worker: no actions', () => {
    expect(invitationView(invitation({ initiated_by: 'worker' }))).toMatchObject({ canWithdraw: false, showExpires: true });
  });
  it('accepted: success badge and the contact caption', () => {
    expect(invitationView(invitation({ status: 'accepted' }))).toEqual({
      tone: 'success', showExpires: false, canWithdraw: false, showContact: true,
    });
  });
  it.each(['declined', 'withdrawn', 'expired'] as const)('%s: neutral badge, no actions', (status) => {
    expect(invitationView(invitation({ status }))).toEqual({
      tone: 'neutral', showExpires: false, canWithdraw: false, showContact: false,
    });
  });
});
