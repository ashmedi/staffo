import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useSignOutOnSessionError } from '../hooks';

jest.mock('@/features/push/unregister', () => ({ unregisterCurrentToken: jest.fn() }));
const mockApiSignOut = jest.fn();
jest.mock('../api', () => ({ signOut: () => mockApiSignOut() }));
jest.mock('../AuthProvider', () => ({ useAuthContext: () => ({ session: null, isLoading: false }) }));

const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((c) => c.clear()));

async function setup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(queryClient);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  await renderHook(() => useSignOutOnSessionError(), { wrapper });
  const failQueries = (...errors: unknown[]) =>
    act(async () => {
      await Promise.all(
        errors.map((error, i) => queryClient.prefetchQuery({ queryKey: ['q', i], queryFn: () => Promise.reject(error) })),
      );
    });
  return { failQueries };
}

describe('useSignOutOnSessionError', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockApiSignOut.mockResolvedValue(undefined);
  });

  it.each([
    { message: 'not_authenticated' },
    { status: 401, message: 'x' },
    { code: 'PGRST301', message: 'JWT expired' },
    { code: 'PGRST303', message: 'x' },
  ])('signs out when a query fails with %p', async (error) => {
    const { failQueries } = await setup();
    await failQueries(error);
    await waitFor(() => expect(mockApiSignOut).toHaveBeenCalledTimes(1));
  });

  it('signs out once when several queries fail together', async () => {
    mockApiSignOut.mockReturnValue(new Promise(() => {}));
    const { failQueries } = await setup();
    await failQueries({ message: 'not_authenticated' }, { message: 'not_authenticated' });
    await waitFor(() => expect(mockApiSignOut).toHaveBeenCalled());
    expect(mockApiSignOut).toHaveBeenCalledTimes(1);
  });

  it('ignores other errors', async () => {
    const { failQueries } = await setup();
    await failQueries({ message: 'Network request failed' }, { message: 'request_not_found' });
    expect(mockApiSignOut).not.toHaveBeenCalled();
  });
});
