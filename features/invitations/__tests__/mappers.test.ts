import { invitation } from '../__fixtures__';
import { effectiveStatus, pendingCount, splitInvitations, statusView } from '../mappers';
import { invitationStatuses } from '../schemas';

const NOW = new Date('2030-03-03T12:00:00+01:00');
const future = (hours: number) => new Date(NOW.getTime() + hours * 3600_000).toISOString();

describe('statusView', () => {
  it('pending: both actions, no contact, no banner', () => {
    expect(statusView('pending')).toEqual({ tone: 'warning', canRespond: true, showContact: false, banner: null });
  });
  it('accepted: contact, no actions', () => {
    expect(statusView('accepted')).toEqual({ tone: 'success', canRespond: false, showContact: true, banner: null });
  });
  it.each(['declined', 'withdrawn', 'expired', 'cancelled'] as const)('%s: a banner, no actions, no contact', (status) => {
    expect(statusView(status)).toMatchObject({ canRespond: false, showContact: false, banner: status });
  });
  it('has a view for every status', () => {
    for (const status of invitationStatuses) expect(statusView(status).tone).toBeTruthy();
  });
});

describe('effectiveStatus', () => {
  it('turns a pending invitation past its expiry into expired', () => {
    expect(effectiveStatus(invitation({ expires_at: future(-1) }), NOW)).toBe('expired');
    expect(effectiveStatus(invitation({ expires_at: future(1) }), NOW)).toBe('pending');
  });
  it('leaves other statuses alone, even after the expiry', () => {
    expect(effectiveStatus(invitation({ status: 'accepted', expires_at: future(-1) }), NOW)).toBe('accepted');
    expect(effectiveStatus(invitation({ status: 'cancelled', expires_at: future(-1) }), NOW)).toBe('cancelled');
  });
});

describe('splitInvitations', () => {
  const list = [
    invitation({ match_id: 'p-late', expires_at: future(10), created_at: future(-5) }),
    invitation({ match_id: 'p-soon', expires_at: future(2), created_at: future(-6) }),
    invitation({ match_id: 'old-pending', expires_at: future(-3), created_at: future(-30) }),
    invitation({ match_id: 'acc', status: 'accepted', created_at: future(-2) }),
    invitation({ match_id: 'dec', status: 'declined', created_at: future(-9) }),
  ];

  it('puts pending ones first by soonest expiry and everything else in the history, newest first', () => {
    const { pending, history } = splitInvitations(list, NOW);
    expect(pending.map((i) => i.match_id)).toEqual(['p-soon', 'p-late']);
    expect(history.map((i) => i.match_id)).toEqual(['acc', 'dec', 'old-pending']);
  });
  it('counts pending (not expired) invitations', () => {
    expect(pendingCount(list, NOW)).toBe(2);
    expect(pendingCount([], NOW)).toBe(0);
  });
  it('does not change the input', () => {
    const copy = [...list];
    splitInvitations(list, NOW);
    expect(list).toEqual(copy);
  });
});
