import { QueryClient } from '@tanstack/react-query';

import { invalidateForNotification, notificationTarget, openNotificationTarget } from '../navigation';

const MATCH = '11111111-1111-4111-8111-111111111111';
const REQUEST = '22222222-2222-4222-8222-222222222222';

describe('notificationTarget', () => {
  it.each([
    'invitation_received',
    'invitation_withdrawn',
    'request_cancelled',
    'shift_removed',
    'shift_reminder_24h',
    'shift_reminder_2h',
    'invitation_expiring',
  ])(
    '%s opens the invitation for a worker',
    (kind) => {
      expect(notificationTarget({ kind, match_id: MATCH, request_id: REQUEST }, 'worker')).toBe(
        `/invitations/${MATCH}`,
      );
    },
  );

  it.each(['invitation_accepted', 'invitation_declined', 'shift_cancelled', 'shift_missing_workers'])('%s opens the request for an employer', (kind) => {
    expect(notificationTarget({ kind, match_id: MATCH, request_id: REQUEST }, 'employer')).toBe(`/requests/${REQUEST}`);
  });

  it('the availability reminder opens the Start tab with the card highlighted, for workers only', () => {
    expect(notificationTarget({ kind: 'availability_stale' }, 'worker')).toEqual({
      pathname: '/',
      params: { highlight: 'availability' },
    });
    expect(notificationTarget({ kind: 'availability_stale' }, 'employer')).toBeNull();
    expect(notificationTarget({ kind: 'availability_stale' }, null)).toBeNull();
  });

  it('reminders of the other role open nothing', () => {
    expect(notificationTarget({ kind: 'shift_reminder_2h', match_id: MATCH }, 'employer')).toBeNull();
    expect(notificationTarget({ kind: 'shift_missing_workers', request_id: REQUEST }, 'worker')).toBeNull();
  });

  it('returns null for the wrong role', () => {
    expect(notificationTarget({ kind: 'invitation_received', match_id: MATCH }, 'employer')).toBeNull();
    expect(notificationTarget({ kind: 'invitation_accepted', request_id: REQUEST }, 'worker')).toBeNull();
    expect(notificationTarget({ kind: 'invitation_received', match_id: MATCH }, null)).toBeNull();
  });

  it('returns null for unknown kinds, missing or malformed ids and bad data', () => {
    expect(notificationTarget({ kind: 'something_else', match_id: MATCH }, 'worker')).toBeNull();
    expect(notificationTarget({ kind: 'invitation_received' }, 'worker')).toBeNull();
    expect(notificationTarget({ kind: 'invitation_received', match_id: 'not-a-uuid' }, 'worker')).toBeNull();
    expect(notificationTarget({ kind: 'invitation_received', match_id: '../../x' }, 'worker')).toBeNull();
    expect(notificationTarget({ kind: 'invitation_accepted', request_id: 42 }, 'employer')).toBeNull();
    expect(notificationTarget(null, 'worker')).toBeNull();
    expect(notificationTarget('text', 'worker')).toBeNull();
    expect(notificationTarget(undefined, 'worker')).toBeNull();
  });
});

describe('openNotificationTarget', () => {
  it('navigates to the Start tab and pushes everything else', () => {
    const router = { push: jest.fn(), navigate: jest.fn() };
    openNotificationTarget(router, { pathname: '/', params: { highlight: 'availability' } });
    expect(router.navigate).toHaveBeenCalledWith({ pathname: '/', params: { highlight: 'availability' } });
    expect(router.push).not.toHaveBeenCalled();

    openNotificationTarget(router, `/invitations/${MATCH}`);
    expect(router.push).toHaveBeenCalledWith(`/invitations/${MATCH}`);
    expect(router.navigate).toHaveBeenCalledTimes(1);
  });
});

describe('invalidateForNotification', () => {
  const clients: QueryClient[] = [];
  afterEach(() => clients.splice(0).forEach((c) => c.clear()));

  function setup(keys: readonly (readonly unknown[])[]) {
    const queryClient = new QueryClient();
    clients.push(queryClient);
    keys.forEach((key) => queryClient.setQueryData(key, 1));
    return queryClient;
  }
  const stale = (queryClient: QueryClient, key: readonly unknown[]) => queryClient.getQueryState(key)?.isInvalidated;

  it('refreshes invitation and request queries of the notification', () => {
    const keys = [
      ['invitations'],
      ['invitation', MATCH],
      ['matchContacts', MATCH],
      ['requests'],
      ['request', REQUEST],
      ['request', REQUEST, 'invitations'],
      ['request', REQUEST, 'contacts'],
      ['request', REQUEST, 'workers'],
    ] as const;
    const queryClient = setup(keys);
    invalidateForNotification(queryClient, { kind: 'invitation_received', match_id: MATCH, request_id: REQUEST });
    keys.forEach((key) => expect(stale(queryClient, key)).toBe(true));
  });

  it('leaves other ids alone and survives malformed data', () => {
    const other = '33333333-3333-4333-8333-333333333333';
    const queryClient = setup([['invitation', other], ['invitations']]);
    invalidateForNotification(queryClient, { match_id: 'bad' });
    invalidateForNotification(queryClient, null);
    expect(stale(queryClient, ['invitation', other])).toBeFalsy();
    expect(stale(queryClient, ['invitations'])).toBe(true);
  });
});
