import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { AuthProvider, useAuthContext } from '../AuthProvider';

const session = (userId: string) => ({ user: { id: userId } }) as Session;

const mockGetSession = jest.fn();
const mockSignOut = jest.fn();
let mockRecoveryFlag = false;
jest.mock('../recovery', () => ({
  recoveryFlag: { isSet: () => mockRecoveryFlag, set: (on: boolean) => (mockRecoveryFlag = on) },
}));
let mockEmit: (event: AuthChangeEvent, session: Session | null) => void;
jest.mock('../api', () => ({
  getSession: () => mockGetSession(),
  signOut: () => mockSignOut(),
  onAuthStateChange: (callback: typeof mockEmit) => {
    mockEmit = callback;
    return { data: { subscription: { unsubscribe: jest.fn() } } };
  },
}));

const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((c) => c.clear()));

/** The provider, signed in as `userId`, with data of that account in the cache. */
async function setup(userId: string | null) {
  mockGetSession.mockResolvedValue(userId ? session(userId) : null);
  const queryClient = new QueryClient();
  clients.push(queryClient);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
  const rendered = await renderHook(() => useAuthContext(), { wrapper });
  await waitFor(() => expect(rendered.result.current.isLoading).toBe(false));
  queryClient.setQueryData(['workerProfile'], { phone: 'private' });
  const cached = () => queryClient.getQueryData(['workerProfile']);
  const emit = (event: AuthChangeEvent, next: Session | null) => act(async () => mockEmit(event, next));
  return { ...rendered, cached, emit };
}

describe('AuthProvider: cached data belongs to one account', () => {
  it('clears the cache when the session ends without "Sign out" (revoked or expired)', async () => {
    const { result, cached, emit } = await setup('user-a');
    await emit('SIGNED_OUT', null);
    expect(result.current.session).toBeNull();
    expect(cached()).toBeUndefined();
  });

  it('clears the cache when another account replaces the session', async () => {
    const { cached, emit } = await setup('user-a');
    await emit('SIGNED_IN', session('user-b'));
    expect(cached()).toBeUndefined();
  });

  it('keeps the cache when the same account refreshes its token or signs in again', async () => {
    const { cached, emit } = await setup('user-a');
    await emit('TOKEN_REFRESHED', session('user-a'));
    await emit('SIGNED_IN', session('user-a'));
    expect(cached()).toEqual({ phone: 'private' });
  });

  it('keeps the cache when a signed-out user signs in', async () => {
    const { cached, emit } = await setup(null);
    await emit('SIGNED_IN', session('user-a'));
    expect(cached()).toEqual({ phone: 'private' });
  });
});

describe('AuthProvider: a password reset the app was closed in', () => {
  afterEach(() => (mockRecoveryFlag = false));

  it('stays locked out and ends the session', async () => {
    mockRecoveryFlag = true;
    let finish: () => void = () => {};
    mockSignOut.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    const { result } = await setup('user-a');
    expect(result.current.isRecovering).toBe(true);
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(result.current.isRecovering).toBe(false);
    expect(mockRecoveryFlag).toBe(false);
  });
});
