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

jest.mock('@/features/profile/hooks', () => ({
  useProfile: () => ({
    data: { first_name: 'Ania' },
    isPending: false,
    isSuccess: true,
    isError: false,
    error: null,
    refetch: jest.fn(),
  }),
}));

const signedInSession = { user: { id: 'user-1' } } as Session;

describe('route guard', () => {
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
});
