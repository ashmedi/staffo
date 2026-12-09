import type { Session } from '@supabase/supabase-js';
import type { ReactNode } from 'react';
import { renderRouter, screen } from 'expo-router/testing-library';

// The root layout follows the device language; pin it to Polish (the reference text).
jest.mock('expo-localization', () => {
  const pl = [{ languageCode: 'pl', languageTag: 'pl-PL' }];
  return { ...jest.requireActual('expo-localization'), getLocales: () => pl, useLocales: () => pl };
});

// Control the session the route guard sees.
let mockSession: Session | null = null;
jest.mock('@/features/auth/AuthProvider', () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
  useAuthContext: () => ({ session: mockSession, isLoading: false }),
}));

let mockProfile: { id: string; first_name: string; role: string | null } | null | undefined = {
  id: 'user-1',
  first_name: 'Ania',
  role: 'worker',
};
let mockProfileError = false;
jest.mock('@/features/profile/hooks', () => ({
  useMyProfile: () => ({
    data: mockProfile,
    isPending: false,
    isSuccess: !mockProfileError,
    isError: mockProfileError,
    isFetching: false,
    error: null,
    refetch: jest.fn(),
  }),
}));

jest.mock('@/features/catalog/hooks', () => ({
  usePositions: () => ({ isPending: false, isError: false, data: [{ id: 1, slug: 'waiter', name: 'Kelner' }], refetch: jest.fn() }),
  useCities: () => ({ isPending: false, isError: false, data: [{ id: 1, name: 'Kraków' }], refetch: jest.fn() }),
}));

const workerData = {
  city_id: 1, city: 'Kraków', max_distance_km: 15, rate_min: null, status: 'now', available_from: null,
  is_visible: true, bio: null, availability_confirmed_at: '2026-12-09T06:37:38+01:00', phone: '+48500100200',
  positions: [{ position_id: 1, experience_months: 24 }], weekdays: [],
};
let mockWorkerProfile: unknown = workerData;
const mockIdleMutation = { mutate: jest.fn(), mutateAsync: jest.fn(), isPending: false, isError: false, error: null };
jest.mock('@/features/worker/hooks', () => ({
  useMyWorkerProfile: () => ({
    data: mockWorkerProfile,
    isPending: mockWorkerProfile === undefined,
    isError: false,
    isFetching: false,
    refetch: jest.fn(),
  }),
  useSetVisibility: () => mockIdleMutation,
  useConfirmAvailability: () => mockIdleMutation,
  useSaveWorkerProfile: () => mockIdleMutation,
}));

const signedInSession = { user: { id: 'user-1' } } as Session;

describe('route guard', () => {
  beforeEach(() => {
    mockProfile = { id: 'user-1', first_name: 'Ania', role: 'worker' };
    mockProfileError = false;
    mockWorkerProfile = workerData;
  });

  it('sends signed-out users from the app area to login', async () => {
    mockSession = null;
    const router = await renderRouter('./app', { initialUrl: '/' });
    expect(router.getPathname()).toBe('/login');
    expect(screen.getByTestId('login-submit')).toBeOnTheScreen();
    expect(screen.queryByTestId('home-greeting')).toBeNull();
  });

  it('lets signed-out users open register', async () => {
    mockSession = null;
    const router = await renderRouter('./app', { initialUrl: '/register' });
    expect(router.getPathname()).toBe('/register');
    expect(screen.getByTestId('register-submit')).toBeOnTheScreen();
  });

  it('shows home with the first name to signed-in users', async () => {
    mockSession = signedInSession;
    const router = await renderRouter('./app', { initialUrl: '/' });
    expect(router.getPathname()).toBe('/');
    expect(screen.getByTestId('home-greeting')).toHaveTextContent('Cześć, Ania!');
  });

  it.each(['/login', '/register'])('keeps signed-in users out of %s', async (url) => {
    mockSession = signedInSession;
    const router = await renderRouter('./app', { initialUrl: url });
    expect(router.getPathname()).toBe('/');
    expect(screen.queryByTestId('login-submit')).toBeNull();
    expect(screen.queryByTestId('register-submit')).toBeNull();
  });

  it('keeps users without a role in onboarding, whatever route they open', async () => {
    mockSession = signedInSession;
    mockProfile = { id: 'user-1', first_name: 'Ania', role: null };
    const router = await renderRouter('./app', { initialUrl: '/' });
    expect(router.getPathname()).toBe('/role');
    expect(screen.getByTestId('role-continue')).toBeOnTheScreen();
    expect(screen.queryByTestId('home-greeting')).toBeNull();
  });

  it('shows the error view when the profile cannot be loaded', async () => {
    mockSession = signedInSession;
    mockProfile = undefined;
    mockProfileError = true;
    await renderRouter('./app', { initialUrl: '/' });
    expect(screen.getByTestId('profile-error')).toBeOnTheScreen();
    expect(screen.getByTestId('profile-retry')).toBeOnTheScreen();
    expect(screen.getByTestId('profile-sign-out')).toBeOnTheScreen();
  });

  it('sends a worker without a worker profile to step 1 of the wizard', async () => {
    mockSession = signedInSession;
    mockWorkerProfile = null;
    const router = await renderRouter('./app', { initialUrl: '/' });
    expect(router.getPathname()).toBe('/positions');
    expect(screen.getByTestId('position-chip-waiter')).toBeOnTheScreen();
    expect(screen.queryByTestId('home-greeting')).toBeNull();
  });

  it('never sends an employer to the wizard', async () => {
    mockSession = signedInSession;
    mockProfile = { id: 'user-1', first_name: 'Ania', role: 'employer' };
    mockWorkerProfile = undefined;
    const router = await renderRouter('./app', { initialUrl: '/positions' });
    expect(router.getPathname()).toBe('/');
    expect(screen.getByTestId('home-greeting')).toBeOnTheScreen();
    expect(screen.queryByTestId('worker-summary')).toBeNull();
  });

  it('shows the worker summary on home', async () => {
    mockSession = signedInSession;
    await renderRouter('./app', { initialUrl: '/' });
    expect(screen.getByTestId('worker-summary')).toBeOnTheScreen();
    expect(screen.getByTestId('home-role')).toHaveTextContent('Pracownik');
    expect(screen.queryByText(/500100200/)).toBeNull();
  });
});
