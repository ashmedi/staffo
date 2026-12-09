import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { invitationsKey, useDismissWorker, useInviteWorker, useWithdrawInvitation, workersKey } from '../hooks';
import { worker } from '../__fixtures__';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
const mockSignOut = jest.fn();
jest.mock('@/features/auth/hooks', () => ({ useSignOut: () => ({ mutate: mockSignOut }) }));
const mockInvite = jest.fn();
const mockDismiss = jest.fn();
const mockWithdraw = jest.fn();
jest.mock('../api', () => ({
  inviteWorker: (...args: unknown[]) => mockInvite(...args),
  dismissWorker: (...args: unknown[]) => mockDismiss(...args),
  withdrawInvitation: (...args: unknown[]) => mockWithdraw(...args),
  searchWorkers: jest.fn(),
  listRequestInvitations: jest.fn(),
}));

const RID = 'request-1';
const w1 = worker({ worker_id: 'w1' });
const w2 = worker({ worker_id: 'w2', first_name: 'Ola' });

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
  queryClient.setQueryData(workersKey(RID), [w1, w2]);
  queryClient.setQueryData(invitationsKey(RID), []);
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

describe('useInviteWorker', () => {
  beforeEach(() => jest.clearAllMocks());

  it('removes the worker from the cache and invalidates the invitations', async () => {
    mockInvite.mockResolvedValue('match-1');
    const { queryClient, wrapper } = setup();
    const { result } = await hook(() => useInviteWorker(RID), wrapper);
    await act(async () => {
      await result.current.mutateAsync('w1');
    });
    expect(mockInvite).toHaveBeenCalledWith(RID, 'w1');
    expect(queryClient.getQueryData(workersKey(RID))).toEqual([w2]);
    expect(queryClient.getQueryState(invitationsKey(RID))?.isInvalidated).toBe(true);
  });

  it('keeps the list on invitation_limit', async () => {
    mockInvite.mockRejectedValue({ message: 'invitation_limit' });
    const { queryClient, wrapper } = setup();
    const { result } = await hook(() => useInviteWorker(RID), wrapper);
    await act(async () => {
      await result.current.mutateAsync('w1').catch(() => {});
    });
    expect(queryClient.getQueryData(workersKey(RID))).toEqual([w1, w2]);
    expect(queryClient.getQueryState(workersKey(RID))?.isInvalidated).toBe(false);
  });

  it('refetches the list on worker_not_available and both lists on already_invited', async () => {
    const { queryClient, wrapper } = setup();
    const { result } = await hook(() => useInviteWorker(RID), wrapper);
    mockInvite.mockRejectedValueOnce({ message: 'worker_not_available' });
    await act(async () => {
      await result.current.mutateAsync('w1').catch(() => {});
    });
    expect(queryClient.getQueryState(workersKey(RID))?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(invitationsKey(RID))?.isInvalidated).toBe(false);

    queryClient.setQueryData(workersKey(RID), [w1, w2]);
    mockInvite.mockRejectedValueOnce({ message: 'already_invited' });
    await act(async () => {
      await result.current.mutateAsync('w1').catch(() => {});
    });
    expect(queryClient.getQueryState(invitationsKey(RID))?.isInvalidated).toBe(true);
  });

  it('signs the user out when the session expired', async () => {
    mockInvite.mockRejectedValue({ message: 'not_authenticated' });
    const { wrapper } = setup();
    const { result } = await hook(() => useInviteWorker(RID), wrapper);
    await act(async () => {
      await result.current.mutateAsync('w1').catch(() => {});
    });
    expect(mockSignOut).toHaveBeenCalled();
  });
});

describe('useDismissWorker', () => {
  beforeEach(() => jest.clearAllMocks());

  it('removes the worker optimistically, before the request finishes', async () => {
    let finish: () => void = () => {};
    mockDismiss.mockReturnValue(new Promise<void>((r) => (finish = r)));
    const { queryClient, wrapper } = setup();
    const { result } = await hook(() => useDismissWorker(RID), wrapper);
    let done: Promise<void> = Promise.resolve();
    await act(async () => {
      done = result.current.mutateAsync('w1');
      // Let onMutate run: the removal happens before the request finishes.
      await waitFor(() => expect(queryClient.getQueryData(workersKey(RID))).toEqual([w2]));
    });
    expect(mockDismiss).toHaveBeenCalledWith(RID, 'w1');
    await act(async () => {
      finish();
      await done;
    });
    expect(queryClient.getQueryData(workersKey(RID))).toEqual([w2]);
  });

  it('puts the worker back when the request fails', async () => {
    mockDismiss.mockRejectedValue({ message: 'Network request failed' });
    const { queryClient, wrapper } = setup();
    const { result } = await hook(() => useDismissWorker(RID), wrapper);
    await act(async () => {
      await result.current.mutateAsync('w1').catch(() => {});
    });
    expect(queryClient.getQueryData(workersKey(RID))).toEqual([w1, w2]);
  });
});

describe('useWithdrawInvitation', () => {
  beforeEach(() => jest.clearAllMocks());

  it('invalidates the invitations after success and after an error', async () => {
    const { queryClient, wrapper } = setup();
    const { result } = await hook(() => useWithdrawInvitation(RID), wrapper);
    mockWithdraw.mockResolvedValueOnce(undefined);
    await act(async () => {
      await result.current.mutateAsync('m1');
    });
    expect(mockWithdraw.mock.calls[0][0]).toBe('m1');
    expect(queryClient.getQueryState(invitationsKey(RID))?.isInvalidated).toBe(true);

    queryClient.setQueryData(invitationsKey(RID), []);
    mockWithdraw.mockRejectedValueOnce({ message: 'not_pending' });
    await act(async () => {
      await result.current.mutateAsync('m1').catch(() => {});
    });
    expect(queryClient.getQueryState(invitationsKey(RID))?.isInvalidated).toBe(true);
  });
});
