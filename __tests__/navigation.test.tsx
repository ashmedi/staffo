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

const signedInSession = { user: { id: 'user-1' } } as Session;

describe('route guard', () => {
  beforeEach(() => {
    mockProfile = { id: 'user-1', first_name: 'Ania', role: 'worker' };
    mockProfileError = false;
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
});
