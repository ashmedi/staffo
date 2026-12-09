import { mapInvitationError } from '../errors';

describe('mapInvitationError', () => {
  it.each([
    ['invitation_expired', 'invitations.errors.expired'],
    ['request_not_open', 'invitations.errors.requestNotOpen'],
    ['not_pending', 'invitations.errors.notPending'],
    ['company_not_verified', 'invitations.errors.notVerified'],
  ])('%s -> %s and a refetch', (message, key) => {
    expect(mapInvitationError({ message })).toEqual({ key, refetch: true });
  });
  it('overlap -> message only (the screen stays as it is)', () => {
    expect(mapInvitationError({ message: 'overlap' })).toEqual({ key: 'invitations.errors.overlap' });
  });
  it.each(['match_not_found', 'request_not_found'])('%s -> not found, back to the list', (message) => {
    expect(mapInvitationError({ message })).toEqual({ key: 'invitations.errors.notFound', notFound: true });
  });
  it('contact_unavailable -> refetch the invitation and hide the contact', () => {
    expect(mapInvitationError({ message: 'contact_unavailable' })).toEqual({
      key: 'invitations.errors.contactUnavailable', refetch: true, hideContact: true,
    });
  });
  it('invalid_answer -> generic message', () => {
    expect(mapInvitationError({ message: 'invalid_answer' })).toEqual({ key: 'common.errors.unknown' });
  });
  it('not_authenticated and 401 -> sign out', () => {
    expect(mapInvitationError({ message: 'not_authenticated' }).signOut).toBe(true);
    expect(mapInvitationError({ status: 401, message: 'x' }).signOut).toBe(true);
  });
  it('network failure and anything else', () => {
    expect(mapInvitationError({ message: 'TypeError: Network request failed' }).key).toBe('common.errors.network');
    expect(mapInvitationError({ message: 'boom' }).key).toBe('common.errors.unknown');
    expect(mapInvitationError(null).key).toBe('common.errors.unknown');
  });
});
