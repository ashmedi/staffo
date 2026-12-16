import type { Session } from '@supabase/supabase-js';
import type { ReactNode } from 'react';
import { router as appRouter } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

// The root layout follows the device language; pin it to Polish (the reference text).
jest.mock('expo-localization', () => {
  const pl = [{ languageCode: 'pl', languageTag: 'pl-PL' }];
  return { ...jest.requireActual('expo-localization'), getLocales: () => pl, useLocales: () => pl };
});

const mockSetLanguage = jest.fn((_language: string) => Promise.resolve());
jest.mock('@/features/language/api', () => ({ setLanguage: (language: string) => mockSetLanguage(language) }));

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
// The legal gate (spec 10) is passed: the current documents are accepted.
let mockLegalAccepted = true;
jest.mock('@/features/legal/hooks', () => ({
  useAcceptLegal: () => ({ mutate: jest.fn(), isPending: false, isError: false }),
  useLegalAcceptance: () => ({ data: mockLegalAccepted, isPending: false, isError: false, isFetching: false, refetch: jest.fn() }),
}));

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

const companyData = {
  company_id: 'c1', name: 'Restauracja X', tax_id: '1234563218', is_verified: true, verified_at: '2026-12-09T08:00:00Z',
  phone: '+48500100200',
  locations: [{ id: 'l1', name: 'Kazimierz', address: 'ul. Długa 1', city_id: 1, city: 'Kraków' }],
};
let mockCompany: unknown = companyData;
jest.mock('@/features/employer/hooks', () => ({
  useMyCompany: () => ({
    data: mockCompany,
    isPending: mockCompany === undefined,
    isError: false,
    isFetching: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
  useRegisterCompany: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useUpdateMyCompany: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));

jest.mock('@/features/shifts/hooks', () => ({
  shiftsKey: ['shifts'],
  useMyShifts: () => ({ data: [], isPending: false, isError: false, isRefetching: false, refetch: jest.fn() }),
  useUpcomingShifts: () => ({ data: [], isPending: false, isError: false, isRefetching: false, refetch: jest.fn() }),
  useCancelShift: () => ({ mutateAsync: jest.fn(), isPending: false, isError: false, error: null }),
}));
// The notifications switch is tested on its own (features/push).
jest.mock('@/features/push/components/PushSettings', () => ({ PushSettings: () => null }));

jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
  DateTimePickerAndroid: { open: jest.fn() },
}));
let mockRequests: unknown[] = [];
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
let mockMyInvitation: unknown = null;
jest.mock('@/features/invitations/hooks', () => ({
  useMyInvitations: () => ({ data: [], isPending: false, isError: false, isRefetching: false, refetch: jest.fn() }),
  useInvitation: () => ({ data: mockMyInvitation, isPending: false, isError: false, isRefetching: false, refetch: jest.fn() }),
  useMatchContacts: () => ({ data: [], isPending: false, isError: false, refetch: jest.fn() }),
  useRespondMatch: () => ({ mutateAsync: jest.fn(), isPending: false, variables: undefined }),
}));
jest.mock('@/features/matching/hooks', () => ({
  contactsKey: (id: string) => ['request', id, 'contacts'],
  useRequestContacts: () => ({ data: [], isError: false, refetch: jest.fn() }),
  invitationsKey: (id: string) => ['request', id, 'invitations'],
  workersKey: (id: string) => ['request', id, 'workers'],
  useRequestInvitations: () => ({ data: [], isPending: false, isError: false, refetch: jest.fn() }),
  useWithdrawInvitation: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useSearchWorkers: () => ({ data: [], isPending: false, isError: false, isRefetching: false, refetch: jest.fn() }),
  useInviteWorker: () => ({ mutateAsync: jest.fn() }),
  useDismissWorker: () => ({ mutateAsync: jest.fn() }),
}));
jest.mock('@/features/requests/hooks', () => ({
  useMyRequests: () => ({
    data: mockRequests,
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
  useMyRequest: () => ({ data: undefined, isPending: false, isError: false, refetch: jest.fn() }),
  useCreateRequest: () => ({ mutateAsync: jest.fn() }),
  useCancelRequest: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useMarkRequestFilled: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));

const signedInSession = { user: { id: 'user-1' } } as Session;

describe('route guard', () => {
  beforeEach(() => {
    mockProfile = { id: 'user-1', first_name: 'Ania', role: 'worker' };
    mockProfileError = false;
    mockWorkerProfile = workerData;
    mockCompany = companyData;
    mockRequests = [];
    mockMyInvitation = null;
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
    expect(screen.getByTestId('employer-home-company')).toBeOnTheScreen();
  });

  it('shows availability and the next shift on the worker Start tab', async () => {
    mockSession = signedInSession;
    await renderRouter('./app', { initialUrl: '/' });
    expect(screen.getByTestId('availability-card')).toBeOnTheScreen();
    expect(screen.getByTestId('next-shift-empty')).toBeOnTheScreen();
    expect(screen.queryByTestId('invitations-teaser')).toBeNull();
    expect(screen.getByTestId('home-role')).toHaveTextContent('Pracownik');
    expect(screen.queryByText(/500100200/)).toBeNull();
  });

  describe('employer', () => {
    beforeEach(() => {
      mockSession = signedInSession;
      mockProfile = { id: 'user-1', first_name: 'Ania', role: 'employer' };
      mockWorkerProfile = undefined;
    });

    it('sends an employer without a company to step 1 of the company wizard', async () => {
      mockCompany = null;
      const router = await renderRouter('./app', { initialUrl: '/' });
      expect(router.getPathname()).toBe('/company');
      expect(screen.getByTestId('company-name')).toBeOnTheScreen();
      expect(screen.queryByTestId('home-greeting')).toBeNull();
    });

    it('keeps an employer without a company in the wizard whatever route they open', async () => {
      mockCompany = null;
      const router = await renderRouter('./app', { initialUrl: '/company/edit' });
      expect(router.getPathname()).toBe('/company');
    });

    it('shows only the awaiting screen to an unverified employer', async () => {
      mockCompany = { ...companyData, is_verified: false, verified_at: null };
      const router = await renderRouter('./app', { initialUrl: '/' });
      expect(router.getPathname()).toBe('/');
      expect(screen.getByTestId('awaiting-title')).toBeOnTheScreen();
      expect(screen.getByTestId('awaiting-status')).toHaveTextContent('Oczekuje na weryfikację');
      expect(screen.getByTestId('awaiting-summary')).toBeOnTheScreen();
      expect(screen.getByTestId('awaiting-support')).toHaveTextContent(/support@example.com/);
      expect(screen.queryByText(/500100200/)).toBeNull();
      expect(screen.queryByTestId('home-greeting')).toBeNull();
    });

    it('shows the company card with the verified badge to a verified employer', async () => {
      await renderRouter('./app', { initialUrl: '/' });
      expect(screen.getByTestId('employer-home-company')).toBeOnTheScreen();
      expect(screen.getByTestId('verified-badge')).toHaveTextContent('Zweryfikowana firma');
      expect(screen.queryByTestId('awaiting-status')).toBeNull();
      expect(screen.getByTestId('home-role')).toHaveTextContent('Pracodawca');
      expect(screen.queryByText(/500100200/)).toBeNull();
    });

    it('shows "New request" and the upcoming shifts on the employer Start tab', async () => {
      await renderRouter('./app', { initialUrl: '/' });
      expect(screen.getByTestId('new-request')).toBeOnTheScreen();
      expect(screen.getByTestId('upcoming-shifts-empty')).toBeOnTheScreen();
    });

    it('shows "My requests" on the Zapytania tab', async () => {
      await renderRouter('./app', { initialUrl: '/requests' });
      expect(screen.getByTestId('request-tab-active')).toBeOnTheScreen();
      expect(screen.getByTestId('request-tab-archive')).toBeOnTheScreen();
      expect(screen.getByTestId('requests-empty-active')).toBeOnTheScreen();
    });

    it('opens the request form from "New request"', async () => {
      const router = await renderRouter('./app', { initialUrl: '/' });
      await fireEvent.press(screen.getByTestId('new-request'));
      expect(router.getPathname()).toBe('/requests/new');
      expect(screen.getByTestId('request-submit')).toBeOnTheScreen();
    });

    it('opens the matching workers screen for a verified employer', async () => {
      const router = await renderRouter('./app', {
        initialUrl: '/requests/3f2b8d1e-6c1a-4b53-9a8e-2f6d1c0b7a11/workers',
      });
      expect(router.getPathname()).toBe('/requests/3f2b8d1e-6c1a-4b53-9a8e-2f6d1c0b7a11/workers');
      expect(screen.getByTestId('workers-empty')).toBeOnTheScreen();
    });

    it('keeps an unverified employer away from the request routes', async () => {
      mockCompany = { ...companyData, is_verified: false, verified_at: null };
      const router = await renderRouter('./app', { initialUrl: '/requests/new' });
      expect(router.getPathname()).toBe('/');
      expect(screen.getByTestId('awaiting-title')).toBeOnTheScreen();
      expect(screen.queryByTestId('request-submit')).toBeNull();
    });

    it('never sends a worker to the company wizard', async () => {
      mockProfile = { id: 'user-1', first_name: 'Ania', role: 'worker' };
      mockWorkerProfile = workerData;
      mockCompany = null;
      const router = await renderRouter('./app', { initialUrl: '/company' });
      expect(router.getPathname()).toBe('/');
      expect(screen.getByTestId('availability-card')).toBeOnTheScreen();
    });
  });

  describe('worker and employer routes', () => {
    it.each(['/requests/new', '/requests/3f2b8d1e-6c1a-4b53-9a8e-2f6d1c0b7a11', '/requests/3f2b8d1e-6c1a-4b53-9a8e-2f6d1c0b7a11/workers', '/company/edit'])(
      'redirects a worker from %s to home',
      async (url) => {
        mockSession = signedInSession;
        const router = await renderRouter('./app', { initialUrl: url });
        expect(router.getPathname()).toBe('/');
        expect(screen.getByTestId('availability-card')).toBeOnTheScreen();
        expect(screen.queryByTestId('new-request')).toBeNull();
        expect(screen.queryByTestId('request-tab-active')).toBeNull();
      },
    );

    it('redirects an employer from the worker profile edit screen to home', async () => {
      mockSession = signedInSession;
      mockProfile = { id: 'user-1', first_name: 'Ania', role: 'employer' };
      mockWorkerProfile = undefined;
      const router = await renderRouter('./app', { initialUrl: '/profile/edit' });
      expect(router.getPathname()).toBe('/');
      expect(screen.getByTestId('employer-home-company')).toBeOnTheScreen();
    });

    it('shows the invitations inbox on the Zaproszenia tab', async () => {
      mockSession = signedInSession;
      await renderRouter('./app', { initialUrl: '/invitations' });
      expect(screen.getByTestId('worker-invitations')).toBeOnTheScreen();
      expect(screen.getByTestId('invitations-segment-pending')).toBeOnTheScreen();
      expect(screen.getByTestId('invitations-empty-pending')).toBeOnTheScreen();
    });

    it('lets a worker open the invitation route (not found for a missing invitation)', async () => {
      mockSession = signedInSession;
      const router = await renderRouter('./app', { initialUrl: '/invitations/5b0c1f3e-7d44-4a52-9e1b-3c8a6d2f9e10' });
      expect(router.getPathname()).toBe('/invitations/5b0c1f3e-7d44-4a52-9e1b-3c8a6d2f9e10');
      expect(screen.getByTestId('invitation-not-found')).toBeOnTheScreen();
    });

    it('redirects an employer from the invitation route to home', async () => {
      mockSession = signedInSession;
      mockProfile = { id: 'user-1', first_name: 'Ania', role: 'employer' };
      mockWorkerProfile = undefined;
      const router = await renderRouter('./app', { initialUrl: '/invitations/5b0c1f3e-7d44-4a52-9e1b-3c8a6d2f9e10' });
      expect(router.getPathname()).toBe('/');
      expect(screen.getByTestId('employer-home-company')).toBeOnTheScreen();
      expect(screen.queryByTestId('invitation-not-found')).toBeNull();
    });

    it('does not show the requests section to a worker', async () => {
      mockSession = signedInSession;
      await renderRouter('./app', { initialUrl: '/' });
      expect(screen.queryByTestId('request-tab-active')).toBeNull();
    });
  });
});

describe('bottom tabs (spec 11)', () => {
  const workerTabs = ['tab-start', 'tab-shifts', 'tab-invitations', 'tab-profile'];
  const employerTabs = ['tab-start', 'tab-requests', 'tab-company'];
  const asEmployer = () => {
    mockProfile = { id: 'user-1', first_name: 'Ania', role: 'employer' };
    mockWorkerProfile = undefined;
  };

  beforeEach(() => {
    mockSession = signedInSession;
    mockProfile = { id: 'user-1', first_name: 'Ania', role: 'worker' };
    mockProfileError = false;
    mockWorkerProfile = workerData;
    mockCompany = companyData;
    mockLegalAccepted = true;
  });

  const expectTabs = (shown: string[]) => {
    for (const id of new Set([...workerTabs, ...employerTabs])) {
      if (shown.includes(id)) expect(screen.getByTestId(id)).toBeOnTheScreen();
      else expect(screen.queryByTestId(id)).toBeNull();
    }
  };

  it('shows the four worker tabs', async () => {
    await renderRouter('./app', { initialUrl: '/' });
    expectTabs(workerTabs);
  });

  it('shows the three employer tabs', async () => {
    asEmployer();
    await renderRouter('./app', { initialUrl: '/' });
    expectTabs(employerTabs);
  });

  it('switches to the profile tab, with the summary and the account actions', async () => {
    const router = await renderRouter('./app', { initialUrl: '/' });
    await fireEvent.press(screen.getByTestId('tab-profile'));
    expect(router.getPathname()).toBe('/profile');
    expect(screen.getByTestId('worker-summary')).toBeOnTheScreen();
    expect(screen.getByTestId('open-settings')).toBeOnTheScreen();
    expect(screen.getByTestId('home-sign-out')).toBeOnTheScreen();
  });

  it('shows the company tab to an employer', async () => {
    asEmployer();
    await renderRouter('./app', { initialUrl: '/' });
    await fireEvent.press(screen.getByTestId('tab-company'));
    expect(screen.getByTestId('company-tab-summary')).toBeOnTheScreen();
    expect(screen.getByTestId('company-blocked')).toBeOnTheScreen();
  });

  it.each(['/shifts', '/invitations', '/profile'])('redirects an employer from %s to Start', async (url) => {
    asEmployer();
    const router = await renderRouter('./app', { initialUrl: url });
    expect(router.getPathname()).toBe('/');
    expect(screen.getByTestId('employer-home-company')).toBeOnTheScreen();
  });

  it('redirects a worker from the requests tab to Start', async () => {
    const router = await renderRouter('./app', { initialUrl: '/requests' });
    expect(router.getPathname()).toBe('/');
    expect(screen.getByTestId('availability-card')).toBeOnTheScreen();
  });

  it('sends the language to the server once after sign-in (spec 12)', async () => {
    mockSetLanguage.mockClear();
    await renderRouter('./app', { initialUrl: '/' });
    expect(mockSetLanguage).toHaveBeenCalledTimes(1);
    expect(mockSetLanguage).toHaveBeenCalledWith('pl');
  });

  it('a "still available?" push brings the worker to Start, even from a details screen', async () => {
    await renderRouter('./app', { initialUrl: '/invitations/5b0c1f3e-7d44-4a52-9e1b-3c8a6d2f9e10' });
    expect(screen.getByTestId('invitation-back')).toBeOnTheScreen();
    await act(() => appRouter.navigate({ pathname: '/', params: { highlight: 'availability' } }));
    expect(screen.getByTestId('availability-card')).toBeOnTheScreen();
    expect(screen.queryByTestId('invitation-back')).toBeNull();
  });

  it('confirms availability with one tap and thanks the worker', async () => {
    mockIdleMutation.mutate.mockImplementationOnce((_variables: unknown, options?: { onSuccess?: () => void }) => options?.onSuccess?.());
    await renderRouter('./app', { initialUrl: '/?highlight=availability' });
    expect(screen.queryByTestId('availability-toast')).toBeNull();
    await fireEvent.press(screen.getByTestId('confirm-availability'));
    expect(screen.getByTestId('availability-toast')).toHaveTextContent('Dziękujemy, dostępność potwierdzona');
    expect(mockIdleMutation.mutate).toHaveBeenCalledTimes(1);
  });

  it('goes back to Start from details opened directly (a notification cold start)', async () => {
    const router = await renderRouter('./app', { initialUrl: '/invitations/5b0c1f3e-7d44-4a52-9e1b-3c8a6d2f9e10' });
    await fireEvent.press(screen.getByTestId('invitation-back'));
    expect(router.getPathname()).toBe('/');
    expect(screen.getByTestId('availability-card')).toBeOnTheScreen();
  });
});

describe('route guard: legal documents and account (spec 10)', () => {
  beforeEach(() => {
    mockProfile = { id: 'user-1', first_name: 'Ania', role: 'worker' };
    mockProfileError = false;
    mockWorkerProfile = workerData;
    mockLegalAccepted = true;
  });

  it('shows only the re-acceptance screen until the documents are accepted', async () => {
    mockSession = signedInSession;
    mockLegalAccepted = false;
    const router = await renderRouter('./app', { initialUrl: '/settings' });
    expect(screen.getByTestId('legal-accept')).toBeOnTheScreen();
    expect(screen.queryByTestId('settings-title')).toBeNull();
    expect(router.getPathname()).toBe('/');
  });

  it.each(['/legal/terms', '/legal/privacy'])('lets signed-out users read %s', async (url) => {
    mockSession = null;
    const router = await renderRouter('./app', { initialUrl: url });
    expect(router.getPathname()).toBe(url);
    expect(screen.getByTestId('legal-back')).toBeOnTheScreen();
  });

  it('does not offer account deletion to signed-out users', async () => {
    mockSession = null;
    await renderRouter('./app', { initialUrl: '/delete-account' });
    expect(screen.queryByTestId('delete-submit')).toBeNull();
  });
});
