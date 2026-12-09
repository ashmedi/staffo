import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useSignOut } from '../hooks';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
const mockUnregister = jest.fn();
jest.mock('@/features/push/unregister', () => ({ unregisterCurrentToken: () => mockUnregister() }));
const mockApiSignOut = jest.fn();
jest.mock('../api', () => ({ signOut: () => mockApiSignOut() }));
jest.mock('../AuthProvider', () => ({ useAuthContext: () => ({ session: null, isLoading: false }) }));

const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((c) => c.clear()));

async function setup() {
  const queryClient = new QueryClient();
  clients.push(queryClient);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const rendered = await renderHook(() => useSignOut(), { wrapper });
  await waitFor(() => expect(rendered.result.current).not.toBeNull());
  return rendered;
}

describe('useSignOut', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockApiSignOut.mockResolvedValue(undefined);
  });

  it('removes the device token first, then signs out', async () => {
    const order: string[] = [];
    mockUnregister.mockImplementation(async () => void order.push('unregister'));
    mockApiSignOut.mockImplementation(async () => void order.push('signOut'));
    const { result, unmount } = await setup();
    await act(async () => result.current.mutateAsync());
    expect(order).toEqual(['unregister', 'signOut']);
    await unmount();
  });
});
