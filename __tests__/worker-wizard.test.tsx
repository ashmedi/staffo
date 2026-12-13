import type { Session } from '@supabase/supabase-js';
import type { ReactNode } from 'react';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

jest.mock('expo-localization', () => {
  const pl = [{ languageCode: 'pl', languageTag: 'pl-PL' }];
  return { ...jest.requireActual('expo-localization'), getLocales: () => pl, useLocales: () => pl };
});
jest.mock('@/features/auth/AuthProvider', () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
  useAuthContext: () => ({ session: { user: { id: 'user-1' } } as Session, isLoading: false }),
}));
// The legal gate (spec 10) is passed: the current documents are accepted.
jest.mock('@/features/legal/hooks', () => ({
  useLegalAcceptance: () => ({ data: true, isPending: false, isError: false, isFetching: false, refetch: jest.fn() }),
}));

jest.mock('@/features/profile/hooks', () => ({
  useMyProfile: () => ({
    data: { id: 'user-1', first_name: 'Ania', role: 'worker' },
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: jest.fn(),
  }),
}));
const mockSave = jest.fn();
jest.mock('@/features/worker/hooks', () => ({
  useMyWorkerProfile: () => ({ data: null, isPending: false, isError: false, isFetching: false, refetch: jest.fn() }),
  useSaveWorkerProfile: () => ({ mutateAsync: mockSave, isPending: false }),
}));
jest.mock('@/features/catalog/hooks', () => ({
  usePositions: () => ({
    isPending: false,
    isError: false,
    data: [
      { id: 1, slug: 'waiter', name: 'Kelner' },
      { id: 2, slug: 'cook', name: 'Kucharz' },
    ],
    refetch: jest.fn(),
  }),
  useCities: () => ({ isPending: false, isError: false, data: [{ id: 7, name: 'Kraków' }], refetch: jest.fn() }),
}));

const isDisabled = (id: string) => screen.getByTestId(id).props.accessibilityState?.disabled === true;

describe('worker wizard', () => {
  beforeEach(() => mockSave.mockReset());

  it('keeps Next disabled until a position and its experience are chosen', async () => {
    await renderRouter('./app', { initialUrl: '/positions' });
    expect(isDisabled('wizard-next')).toBe(true);
    await fireEvent.press(screen.getByTestId('position-chip-waiter'));
    expect(isDisabled('wizard-next')).toBe(true);
    await fireEvent.press(screen.getByTestId('experience-1to2y'));
    expect(isDisabled('wizard-next')).toBe(false);
  });

  it('shows weekday chips for side jobs and the date field for from_date', async () => {
    await renderRouter('./app', { initialUrl: '/availability' });
    expect(screen.queryByTestId('weekday-1')).toBeNull();
    expect(screen.queryByTestId('date-field')).toBeNull();
    expect(isDisabled('wizard-next')).toBe(true);

    await fireEvent.press(screen.getByTestId('status-side_jobs'));
    expect(screen.getByTestId('weekday-1')).toBeOnTheScreen();
    expect(screen.getByTestId('weekday-7')).toBeOnTheScreen();
    expect(isDisabled('wizard-next')).toBe(true);
    await fireEvent.press(screen.getByTestId('weekday-5'));
    expect(isDisabled('wizard-next')).toBe(false);

    await fireEvent.press(screen.getByTestId('status-from_date'));
    expect(screen.getByTestId('date-field')).toBeOnTheScreen();
    expect(screen.queryByTestId('weekday-1')).toBeNull();
    expect(isDisabled('wizard-next')).toBe(true);

    await fireEvent.press(screen.getByTestId('status-now'));
    expect(isDisabled('wizard-next')).toBe(false);
  });

  it('keeps the weekdays when the user switches the status away and back', async () => {
    await renderRouter('./app', { initialUrl: '/availability' });
    await fireEvent.press(screen.getByTestId('status-side_jobs'));
    await fireEvent.press(screen.getByTestId('weekday-5'));
    await fireEvent.press(screen.getByTestId('status-now'));
    await fireEvent.press(screen.getByTestId('status-side_jobs'));
    expect(screen.getByTestId('weekday-5').props.accessibilityState.checked).toBe(true);
    expect(isDisabled('wizard-next')).toBe(false);
  });

  it('keeps the answers after going back and preselects the only city', async () => {
    const router = await renderRouter('./app', { initialUrl: '/positions' });
    await fireEvent.press(screen.getByTestId('position-chip-cook'));
    await fireEvent.press(screen.getByTestId('experience-5yplus'));
    await fireEvent.press(screen.getByTestId('wizard-next'));
    expect(router.getPathname()).toBe('/area');
    expect(screen.getByTestId('city-7').props.accessibilityState.checked).toBe(true);
    expect(screen.getByTestId('distance-15').props.accessibilityState.checked).toBe(true);
    expect(isDisabled('wizard-next')).toBe(false);

    await fireEvent.press(screen.getByTestId('wizard-back'));
    expect(router.getPathname()).toBe('/positions');
    expect(screen.getByTestId('position-chip-cook').props.accessibilityState.checked).toBe(true);
    expect(screen.getByTestId('experience-5yplus').props.accessibilityState.checked).toBe(true);
  });

  it('saves nothing before the last step and saves the whole form once at the end', async () => {
    mockSave.mockResolvedValue(undefined);
    await renderRouter('./app', { initialUrl: '/positions' });
    await fireEvent.press(screen.getByTestId('position-chip-waiter'));
    await fireEvent.press(screen.getByTestId('experience-2to5y'));
    await fireEvent.press(screen.getByTestId('wizard-next'));
    await fireEvent.changeText(screen.getByTestId('rate-input'), '35,5');
    await fireEvent.press(screen.getByTestId('distance-25'));
    await fireEvent.press(screen.getByTestId('wizard-next'));
    await fireEvent.press(screen.getByTestId('status-now'));
    await fireEvent.press(screen.getByTestId('wizard-next'));
    expect(mockSave).not.toHaveBeenCalled();

    expect(isDisabled('wizard-finish')).toBe(true); // default "+48" is not a number yet
    await fireEvent.changeText(screen.getByTestId('phone-input'), '500100200');
    expect(isDisabled('wizard-finish')).toBe(true);
    await waitFor(() => expect(screen.getByTestId('phone-input-error')).toBeOnTheScreen());
    await fireEvent.changeText(screen.getByTestId('phone-input'), '+48 500 100 200');
    expect(isDisabled('wizard-finish')).toBe(false);

    await fireEvent.press(screen.getByTestId('wizard-finish'));
    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(mockSave.mock.calls[0][0]).toMatchObject({
      positions: [{ positionId: 1, experience: '2to5y' }],
      cityId: 7,
      maxDistanceKm: 25,
      rateMin: '35,5',
      status: 'now',
      phone: '+48 500 100 200',
    });
  });

  it('shows the server error on the field when the backend rejects the phone', async () => {
    mockSave.mockRejectedValue({ message: 'invalid_phone' });
    await renderRouter('./app', { initialUrl: '/positions' });
    await fireEvent.press(screen.getByTestId('position-chip-waiter'));
    await fireEvent.press(screen.getByTestId('experience-lt6m'));
    await fireEvent.press(screen.getByTestId('wizard-next'));
    await fireEvent.press(screen.getByTestId('wizard-next'));
    await fireEvent.press(screen.getByTestId('status-now'));
    await fireEvent.press(screen.getByTestId('wizard-next'));
    await fireEvent.changeText(screen.getByTestId('phone-input'), '+48 500 100 200');
    await fireEvent.press(screen.getByTestId('wizard-finish'));
    await waitFor(() => expect(screen.getByTestId('phone-input-error')).toHaveTextContent('Numer telefonu jest nieprawidłowy.'));
  });
});
