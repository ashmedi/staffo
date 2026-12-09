import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { invitation, MATCH_ID } from '../__fixtures__';
import { invitationKey, invitationsKey, matchContactsKey, useMatchContacts, useRespondMatch } from '../hooks';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
const mockSignOut = jest.fn();
jest.mock('@/features/auth/hooks', () => ({ useSignOut: () => ({ mutate: mockSignOut }) }));
const mockRespond = jest.fn();
const mockContacts = jest.fn();
jest.mock('../api', () => ({
  respondMatch: (...args: unknown[]) => mockRespond(...args),
  getMatchContacts: (...args: unknown[]) => mockContacts(...args),
  listMyInvitations: jest.fn(),
  getMyInvitation: jest.fn(),
}));

const clients: QueryClient[] = [];
const unmounts: (() => void | Promise<void>)[] = [];
afterEach(async () => {
  for (const unmount of unmounts.splice(0)) await unmount();
  // Stops the cache's garbage-collection timers, so Jest can exit.
  clients.splice(0).forEach((c) => c.clear());
});

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  clients.push(queryClient);
  queryClient.setQueryData(invitationsKey, [invitation()]);
  queryClient.setQueryData(invitationKey(MATCH_ID), invitation());
  queryClient.setQueryData(matchContactsKey(MATCH_ID), []);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, wrapper };
}

async function hook<T>(callback: () => T, wrapper: (props: { children: ReactNode }) => ReactNode) {
  const rendered = await renderHook(callback, { wrapper });
  unmounts.push(rendered.unmount);
  await waitFor(() => expect(rendered.result.current).not.toBeNull());
  return rendered;
}

const invalidated = (queryClient: QueryClient, key: readonly unknown[]) => queryClient.getQueryState(key)?.isInvalidated;

describe('useRespondMatch', () => {
  beforeEach(() => jest.clearAllMocks());

  it('accepting invalidates the invitations, the invitation and the contacts, and shows "accepted" at once', async () => {
    mockRespond.mockResolvedValue(undefined);
    const { queryClient, wrapper } = setup();
    const { result } = await hook(() => useRespondMatch(), wrapper);
    await act(async () => {
      await result.current.mutateAsync({ id: MATCH_ID, accept: true });
    });
    expect(mockRespond).toHaveBeenCalledWith(MATCH_ID, true);
    expect(invalidated(queryClient, invitationsKey)).toBe(true);
    expect(invalidated(queryClient, invitationKey(MATCH_ID))).toBe(true);
    expect(invalidated(queryClient, matchContactsKey(MATCH_ID))).toBe(true);
    expect(queryClient.getQueryData<{ status: string }>(invitationKey(MATCH_ID))?.status).toBe('accepted');
  });

  it('declining invalidates the invitations but does not touch the contacts', async () => {
    mockRespond.mockResolvedValue(undefined);
    const { queryClient, wrapper } = setup();
    const { result } = await hook(() => useRespondMatch(), wrapper);
    await act(async () => {
      await result.current.mutateAsync({ id: MATCH_ID, accept: false });
    });
    expect(mockRespond).toHaveBeenCalledWith(MATCH_ID, false);
    expect(invalidated(queryClient, invitationsKey)).toBe(true);
    expect(invalidated(queryClient, invitationKey(MATCH_ID))).toBe(true);
    expect(invalidated(queryClient, matchContactsKey(MATCH_ID))).toBe(false);
    expect(queryClient.getQueryData<{ status: string }>(invitationKey(MATCH_ID))?.status).toBe('pending');
    expect(mockContacts).not.toHaveBeenCalled();
  });

  it.each(['invitation_expired', 'request_not_open', 'not_pending', 'overlap'])(
    'refetches the invitation after %s, without a status change in the cache',
    async (message) => {
      mockRespond.mockRejectedValue({ message });
      const { queryClient, wrapper } = setup();
      const { result } = await hook(() => useRespondMatch(), wrapper);
      await act(async () => {
        await result.current.mutateAsync({ id: MATCH_ID, accept: true }).catch(() => {});
      });
      expect(invalidated(queryClient, invitationsKey)).toBe(true);
      expect(invalidated(queryClient, invitationKey(MATCH_ID))).toBe(true);
      expect(queryClient.getQueryData<{ status: string }>(invitationKey(MATCH_ID))?.status).toBe('pending');
    },
  );

  it('signs the user out when the session expired', async () => {
    mockRespond.mockRejectedValue({ message: 'not_authenticated' });
    const { wrapper } = setup();
    const { result } = await hook(() => useRespondMatch(), wrapper);
    await act(async () => {
      await result.current.mutateAsync({ id: MATCH_ID, accept: true }).catch(() => {});
    });
    expect(mockSignOut).toHaveBeenCalled();
  });
});

describe('useMatchContacts', () => {
  beforeEach(() => jest.clearAllMocks());

  it('does not fetch while disabled', async () => {
    const { wrapper } = setup();
    await hook(() => useMatchContacts(MATCH_ID, false), wrapper);
    expect(mockContacts).not.toHaveBeenCalled();
  });

  it('fetches the contacts when enabled', async () => {
    mockContacts.mockResolvedValue([{ role: 'employer', first_name: 'Anna', phone: '+48500100200' }]);
    const { queryClient, wrapper } = setup();
    queryClient.removeQueries({ queryKey: matchContactsKey(MATCH_ID) });
    const { result } = await hook(() => useMatchContacts(MATCH_ID, true), wrapper);
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(mockContacts).toHaveBeenCalledWith(MATCH_ID);
  });

  it('refetches the invitation when the contact is no longer available', async () => {
    mockContacts.mockRejectedValue({ message: 'contact_unavailable' });
    const { queryClient, wrapper } = setup();
    queryClient.removeQueries({ queryKey: matchContactsKey(MATCH_ID) });
    const { result } = await hook(() => useMatchContacts(MATCH_ID, true), wrapper);
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(invalidated(queryClient, invitationKey(MATCH_ID))).toBe(true);
    expect(invalidated(queryClient, invitationsKey)).toBe(true);
  });
});
