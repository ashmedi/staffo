import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import * as api from '../api';
import { ConsentsStep } from '../components/ConsentsStep';
import { RoleStep } from '../components/RoleStep';

jest.mock('../api');
const completeOnboarding = jest.mocked(api.completeOnboarding);

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));
jest.mock('@/features/auth/hooks', () => ({
  useSession: () => ({ session: { user: { id: 'u1' } }, isLoading: false }),
  useSignOut: () => ({ mutate: jest.fn(), isPending: false }),
}));

function Wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('RoleStep', () => {
  beforeEach(() => mockPush.mockReset());

  it('keeps Continue disabled until a card is selected, then passes the role on', async () => {
    await render(<RoleStep />, { wrapper: Wrapper });
    await fireEvent.press(screen.getByTestId('role-continue'));
    expect(mockPush).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('role-card-employer'));
    await fireEvent.press(screen.getByTestId('role-continue'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/consents', params: { role: 'employer' } });
  });
});

async function checkAll() {
  await fireEvent.press(screen.getByTestId('consent-terms'));
  await fireEvent.press(screen.getByTestId('consent-privacy'));
  await fireEvent.press(screen.getByTestId('consent-adult'));
}

describe('ConsentsStep', () => {
  beforeEach(() => {
    completeOnboarding.mockReset();
    mockPush.mockReset();
  });

  it('keeps Finish disabled until all three boxes are checked', async () => {
    await render(<ConsentsStep role="worker" />, { wrapper: Wrapper });
    await fireEvent.press(screen.getByTestId('consent-terms'));
    await fireEvent.press(screen.getByTestId('consent-privacy'));
    await fireEvent.press(screen.getByTestId('consent-finish'));
    expect(completeOnboarding).not.toHaveBeenCalled();
  });

  it('calls completeOnboarding once with the role, even on double press', async () => {
    completeOnboarding.mockReturnValue(new Promise(() => {}));
    await render(<ConsentsStep role="worker" />, { wrapper: Wrapper });
    await checkAll();
    await fireEvent.press(screen.getByTestId('consent-finish'));
    await fireEvent.press(screen.getByTestId('consent-finish'));
    await waitFor(() => expect(completeOnboarding).toHaveBeenCalledTimes(1));
    expect(completeOnboarding).toHaveBeenCalledWith('worker');
  });

  it('shows the network message on failure and keeps the screen', async () => {
    completeOnboarding.mockRejectedValue({ message: 'TypeError: Network request failed' });
    await render(<ConsentsStep role="employer" />, { wrapper: Wrapper });
    await checkAll();
    await fireEvent.press(screen.getByTestId('consent-finish'));
    await waitFor(() => expect(screen.getByTestId('consent-error')).toBeOnTheScreen());
    expect(screen.getByTestId('consent-error')).toHaveTextContent(/Brak połączenia z internetem/);
  });

  it('opens the legal documents', async () => {
    await render(<ConsentsStep role="worker" />, { wrapper: Wrapper });
    await fireEvent.press(screen.getByTestId('consent-privacy-link'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/legal/[doc]', params: { doc: 'privacy' } });
  });
});
