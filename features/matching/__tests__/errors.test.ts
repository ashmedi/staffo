import { mapMatchingError } from '../errors';

describe('mapMatchingError', () => {
  it('worker_not_available -> message and refetch the list', () => {
    expect(mapMatchingError({ message: 'worker_not_available' })).toEqual({
      key: 'matching.errors.workerNotAvailable', refetchWorkers: true,
    });
  });
  it('already_invited -> message, refetch the list and the invitations', () => {
    expect(mapMatchingError({ message: 'already_invited' })).toEqual({
      key: 'matching.errors.alreadyInvited', refetchWorkers: true, refetchInvitations: true,
    });
  });
  it('invitation_limit -> message only (the list stays)', () => {
    expect(mapMatchingError({ message: 'invitation_limit' })).toEqual({ key: 'matching.errors.invitationLimit' });
  });
  it('not_open -> "no longer open"', () => {
    expect(mapMatchingError({ message: 'not_open' })).toMatchObject({ key: 'matching.errors.notOpen', notOpen: true });
  });
  it('not_pending -> message and refetch the invitations', () => {
    expect(mapMatchingError({ message: 'not_pending' })).toEqual({
      key: 'matching.errors.notPending', refetchInvitations: true,
    });
  });
  it.each(['request_not_found', 'match_not_found'])('%s -> not found, back to the list', (message) => {
    expect(mapMatchingError({ message })).toEqual({ key: 'matching.errors.notFound', notFound: true });
  });
  it('company_not_verified -> message and refetch the company', () => {
    expect(mapMatchingError({ message: 'company_not_verified' })).toEqual({
      key: 'matching.errors.notVerified', refetchCompany: true,
    });
  });
  it('not_authenticated and 401 -> sign out', () => {
    expect(mapMatchingError({ message: 'not_authenticated' }).signOut).toBe(true);
    expect(mapMatchingError({ status: 401, message: 'x' }).signOut).toBe(true);
    expect(mapMatchingError({ code: 'PGRST301', message: 'JWT expired' }).signOut).toBe(true);
  });
  it('network failure and anything else', () => {
    expect(mapMatchingError({ message: 'TypeError: Network request failed' }).key).toBe('common.errors.network');
    expect(mapMatchingError({ message: 'boom' }).key).toBe('common.errors.unknown');
    expect(mapMatchingError(undefined).key).toBe('common.errors.unknown');
  });
});
