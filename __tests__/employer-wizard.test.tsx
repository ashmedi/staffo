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
    data: { id: 'user-1', first_name: 'Ania', role: 'employer' },
    isPending: false, isError: false, isFetching: false, refetch: jest.fn(),
  }),
}));
jest.mock('@/features/worker/hooks', () => ({
  useMyWorkerProfile: () => ({ data: undefined, isPending: false, isError: false, isFetching: false, refetch: jest.fn() }),
}));
const mockRegister = jest.fn();
jest.mock('@/features/employer/hooks', () => ({
  useMyCompany: () => ({ data: null, isPending: false, isError: false, isFetching: false, refetch: jest.fn() }),
  useRegisterCompany: () => ({ mutateAsync: mockRegister, isPending: false }),
  useUpdateMyCompany: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));
jest.mock('@/features/catalog/hooks', () => ({
  useCities: () => ({ isPending: false, isError: false, data: [{ id: 7, name: 'Kraków' }], refetch: jest.fn() }),
}));

const isDisabled = (id: string) => screen.getByTestId(id).props.accessibilityState?.disabled === true;

async function fillStep1(nip = '123-456-32-18') {
  await fireEvent.changeText(screen.getByTestId('company-name'), 'Restauracja X');
  await fireEvent.changeText(screen.getByTestId('company-tax-id'), nip);
}

describe('employer wizard', () => {
  beforeEach(() => mockRegister.mockReset());

  it('shows the industry read-only and keeps Next disabled until the name and a valid NIP are entered', async () => {
    await renderRouter('./app', { initialUrl: '/company' });
    expect(screen.getByTestId('company-industry')).toHaveTextContent('Gastronomia');
    expect(isDisabled('wizard-next')).toBe(true);
    await fireEvent.changeText(screen.getByTestId('company-name'), 'Restauracja X');
    expect(isDisabled('wizard-next')).toBe(true);
    await fireEvent.changeText(screen.getByTestId('company-tax-id'), '1234563219'); // wrong checksum
    expect(isDisabled('wizard-next')).toBe(true);
    await waitFor(() => expect(screen.getByTestId('company-tax-id-error')).toBeOnTheScreen());
    await fireEvent.changeText(screen.getByTestId('company-tax-id'), '123456321'); // 9 digits
    expect(isDisabled('wizard-next')).toBe(true);
    await fireEvent.changeText(screen.getByTestId('company-tax-id'), '123 456 32 18');
    expect(isDisabled('wizard-next')).toBe(false);
  });

  it('keeps the answers after going back and preselects the only city', async () => {
    const router = await renderRouter('./app', { initialUrl: '/company' });
    await fillStep1();
    await fireEvent.press(screen.getByTestId('wizard-next'));
    expect(router.getPathname()).toBe('/location');
    expect(screen.getByTestId('city-7').props.accessibilityState.checked).toBe(true);
    expect(isDisabled('wizard-next')).toBe(true);
    await fireEvent.changeText(screen.getByTestId('venue-name'), 'Kazimierz');
    await fireEvent.changeText(screen.getByTestId('venue-address'), 'ul. Długa 1');
    expect(isDisabled('wizard-next')).toBe(false);

    await fireEvent.press(screen.getByTestId('wizard-back'));
    expect(router.getPathname()).toBe('/company');
    expect(screen.getByTestId('company-name').props.value).toBe('Restauracja X');
    expect(screen.getByTestId('company-tax-id').props.value).toBe('123-456-32-18');
  });

  it('saves nothing before the last step, then registers the company once', async () => {
    mockRegister.mockResolvedValue('company-id');
    await renderRouter('./app', { initialUrl: '/company' });
    await fillStep1();
    await fireEvent.press(screen.getByTestId('wizard-next'));
    await fireEvent.changeText(screen.getByTestId('venue-name'), 'Kazimierz');
    await fireEvent.changeText(screen.getByTestId('venue-address'), 'ul. Długa 1');
    await fireEvent.press(screen.getByTestId('wizard-next'));
    expect(mockRegister).not.toHaveBeenCalled();

    expect(isDisabled('wizard-finish')).toBe(true); // "+48" is not a number yet
    await fireEvent.changeText(screen.getByTestId('employer-phone'), '500100200');
    expect(isDisabled('wizard-finish')).toBe(true);
    await fireEvent.changeText(screen.getByTestId('employer-phone'), '+48 500 100 200');
    expect(isDisabled('wizard-finish')).toBe(false);

    await fireEvent.press(screen.getByTestId('wizard-finish'));
    await waitFor(() => expect(mockRegister).toHaveBeenCalledTimes(1));
    expect(mockRegister.mock.calls[0][0]).toMatchObject({
      name: 'Restauracja X', taxId: '123-456-32-18', locationName: 'Kazimierz', address: 'ul. Długa 1',
      cityId: 7, phone: '+48 500 100 200',
    });
  });

  it('shows the server error on the field and takes the user to its step', async () => {
    mockRegister.mockRejectedValue({ message: 'invalid_tax_id' });
    const router = await renderRouter('./app', { initialUrl: '/company' });
    await fillStep1();
    await fireEvent.press(screen.getByTestId('wizard-next'));
    await fireEvent.changeText(screen.getByTestId('venue-name'), 'Kazimierz');
    await fireEvent.changeText(screen.getByTestId('venue-address'), 'ul. Długa 1');
    await fireEvent.press(screen.getByTestId('wizard-next'));
    await fireEvent.changeText(screen.getByTestId('employer-phone'), '+48 500 100 200');
    await fireEvent.press(screen.getByTestId('wizard-finish'));
    await waitFor(() => expect(router.getPathname()).toBe('/company'));
    await waitFor(() =>
      expect(screen.getByTestId('company-tax-id-error')).toHaveTextContent('NIP jest nieprawidłowy.'),
    );
  });
});
