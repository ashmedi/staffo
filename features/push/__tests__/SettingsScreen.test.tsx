import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { SettingsScreen } from '../components/SettingsScreen';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('@/features/auth/hooks', () => ({
  useSession: () => ({ session: { user: { id: 'user-1' } } }),
  useSignOut: () => ({ mutate: jest.fn() }),
}));
jest.mock('expo-notifications', () => ({}));

const mockSupported = jest.fn();
const mockGetPermission = jest.fn();
const mockRequestPermission = jest.fn();
jest.mock('../registration', () => ({
  isPushSupported: () => mockSupported(),
  getPermission: () => mockGetPermission(),
  requestPermission: () => mockRequestPermission(),
  getPushToken: jest.fn().mockResolvedValue('ExponentPushToken[abc]'),
}));
const mockSetEnabled = jest.fn();
const mockGetEnabled = jest.fn();
const mockRegister = jest.fn();
jest.mock('../api', () => ({
  setPushEnabled: (...a: unknown[]) => mockSetEnabled(...a),
  getPushEnabled: (...a: unknown[]) => mockGetEnabled(...a),
  registerPushToken: (...a: unknown[]) => mockRegister(...a),
}));

const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((c) => c.clear()));

async function renderScreen() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  clients.push(queryClient);
  return render(
    <QueryClientProvider client={queryClient}>
      <SettingsScreen />
    </QueryClientProvider>,
  );
}

const granted = { status: 'granted', canAskAgain: true };

describe('SettingsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSupported.mockReturnValue(true);
    mockGetPermission.mockResolvedValue(granted);
    mockRequestPermission.mockResolvedValue(granted);
    mockGetEnabled.mockResolvedValue(true);
    mockSetEnabled.mockResolvedValue(undefined);
    mockRegister.mockResolvedValue(undefined);
  });

  it('reflects the stored switch', async () => {
    await renderScreen();
    await waitFor(() => expect(screen.getByTestId('push-switch').props.value).toBe(true));
  });

  it('shows OFF until the phone permission is granted, and ON once the user allows it', async () => {
    mockGetPermission.mockResolvedValue({ status: 'undetermined', canAskAgain: true });
    mockRequestPermission.mockImplementation(async () => {
      mockGetPermission.mockResolvedValue(granted);
      return granted;
    });
    await renderScreen();
    await waitFor(() => expect(screen.getByTestId('push-switch').props.value).toBe(false));
    expect(screen.queryByTestId('push-blocked')).toBeNull();
    await fireEvent(screen.getByTestId('push-switch'), 'valueChange', true);
    await waitFor(() => expect(screen.getByTestId('push-switch').props.value).toBe(true));
    await waitFor(() => expect(mockRegister).toHaveBeenCalled());
  });

  it('switching off calls set_push_enabled(false) and keeps the token', async () => {
    await renderScreen();
    await waitFor(() => expect(screen.getByTestId('push-switch').props.value).toBe(true));
    await fireEvent(screen.getByTestId('push-switch'), 'valueChange', false);
    await waitFor(() => expect(mockSetEnabled).toHaveBeenCalledWith(false));
    await waitFor(() => expect(screen.getByTestId('push-switch').props.value).toBe(false));
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('switching on with permission granted enables and registers the token', async () => {
    mockGetEnabled.mockResolvedValue(false);
    await renderScreen();
    await waitFor(() => expect(screen.getByTestId('push-switch').props.value).toBe(false));
    await waitFor(() => expect(mockGetPermission).toHaveBeenCalled());
    await fireEvent(screen.getByTestId('push-switch'), 'valueChange', true);
    await waitFor(() => expect(mockSetEnabled).toHaveBeenCalledWith(true));
    await waitFor(() => expect(mockRegister).toHaveBeenCalledWith('ExponentPushToken[abc]', 'android'));
    expect(mockRequestPermission).not.toHaveBeenCalled();
  });

  it('switching on asks the system when permission was never decided', async () => {
    mockGetEnabled.mockResolvedValue(false);
    mockGetPermission.mockResolvedValue({ status: 'undetermined', canAskAgain: true });
    await renderScreen();
    await waitFor(() => expect(screen.getByTestId('push-switch').props.value).toBe(false));
    await waitFor(() => expect(mockGetPermission).toHaveBeenCalled());
    await fireEvent(screen.getByTestId('push-switch'), 'valueChange', true);
    await waitFor(() => expect(mockRequestPermission).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mockSetEnabled).toHaveBeenCalledWith(true));
  });

  it('rolls the switch back and shows the network message when saving fails', async () => {
    mockSetEnabled.mockRejectedValue({ message: 'Network request failed' });
    await renderScreen();
    await waitFor(() => expect(screen.getByTestId('push-switch').props.value).toBe(true));
    await fireEvent(screen.getByTestId('push-switch'), 'valueChange', false);
    await waitFor(() => expect(screen.getByTestId('push-error')).toHaveTextContent(/Brak połączenia z internetem/));
    expect(screen.getByTestId('push-switch').props.value).toBe(true);
  });

  it('shows the hint and "Otwórz ustawienia" when the system blocks notifications', async () => {
    mockGetPermission.mockResolvedValue({ status: 'denied', canAskAgain: false });
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    await renderScreen();
    await waitFor(() =>
      expect(screen.getByTestId('push-blocked')).toHaveTextContent(/wyłączone w ustawieniach telefonu/),
    );
    await fireEvent.press(screen.getByTestId('push-open-settings'));
    expect(openSettings).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('push-switch').props.value).toBe(false);
    openSettings.mockRestore();
  });

  it('explains that push is unavailable (Expo Go, emulator, iPhone) and disables the switch', async () => {
    mockSupported.mockReturnValue(false);
    await renderScreen();
    await waitFor(() => expect(screen.getByTestId('push-unavailable')).toHaveTextContent(/niedostępne w Expo Go/));
    expect(screen.getByTestId('push-switch').props.disabled).toBe(true);
  });

  it('shows an error with a retry when the switch cannot be loaded', async () => {
    mockGetEnabled.mockRejectedValueOnce(new Error('x')).mockResolvedValue(true);
    await renderScreen();
    await waitFor(() => expect(screen.getByText('Spróbuj ponownie')).toBeOnTheScreen());
    await act(async () => fireEvent.press(screen.getByText('Spróbuj ponownie')));
    await waitFor(() => expect(screen.getByTestId('push-switch')).toBeOnTheScreen());
  });
});
