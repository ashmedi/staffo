import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { pushEnabledKey, pushPromptKey, usePushPrompt, usePushRegistration, usePromptAnswer } from '../hooks';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
const mockSignOut = jest.fn();
jest.mock('@/features/auth/hooks', () => ({
  useSession: () => ({ session: { user: { id: 'user-1' } }, isLoading: false }),
  useSignOut: () => ({ mutate: mockSignOut }),
}));
const mockRemove = jest.fn();
type DeviceToken = { type: 'android'; data: string };
type TokenListener = (token: DeviceToken) => void;
const mockAddTokenListener = jest.fn((_cb: TokenListener) => ({ remove: mockRemove }));
jest.mock('expo-notifications', () => ({ addPushTokenListener: (cb: TokenListener) => mockAddTokenListener(cb) }));
const deviceToken = (data: string): DeviceToken => ({ type: 'android', data });

const mockSupported = jest.fn();
const mockGetPermission = jest.fn();
const mockRequestPermission = jest.fn();
const mockGetToken = jest.fn();
jest.mock('../registration', () => ({
  isPushSupported: () => mockSupported(),
  getPermission: () => mockGetPermission(),
  requestPermission: () => mockRequestPermission(),
  getPushToken: (...a: unknown[]) => mockGetToken(...a),
}));
const mockRegister = jest.fn();
const mockSetEnabled = jest.fn();
const mockGetEnabled = jest.fn();
jest.mock('../api', () => ({
  registerPushToken: (...a: unknown[]) => mockRegister(...a),
  setPushEnabled: (...a: unknown[]) => mockSetEnabled(...a),
  getPushEnabled: (...a: unknown[]) => mockGetEnabled(...a),
}));
const mockAnswered = jest.fn();
const mockMark = jest.fn();
jest.mock('../storage', () => ({
  hasAnsweredPrompt: () => mockAnswered(),
  markPromptAnswered: () => mockMark(),
}));

const clients: QueryClient[] = [];
const unmounts: (() => void | Promise<void>)[] = [];
afterEach(async () => {
  for (const unmount of unmounts.splice(0)) await unmount();
  clients.splice(0).forEach((c) => c.clear());
});

async function hook<T>(callback: () => T) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  clients.push(queryClient);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const rendered = await renderHook(callback, { wrapper });
  unmounts.push(rendered.unmount);
  await waitFor(() => expect(rendered.result.current).not.toBeNull());
  return { ...rendered, queryClient };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSupported.mockReturnValue(true);
  mockGetPermission.mockResolvedValue({ status: 'granted', canAskAgain: true });
  mockRequestPermission.mockResolvedValue({ status: 'granted', canAskAgain: true });
  mockGetToken.mockResolvedValue('ExponentPushToken[abc]');
  mockRegister.mockResolvedValue(undefined);
  mockSetEnabled.mockResolvedValue(undefined);
  mockGetEnabled.mockResolvedValue(true);
  mockAnswered.mockReturnValue(false);
});

describe('usePushRegistration', () => {
  it('registers the token when permission is granted and the switch is on', async () => {
    await hook(() => usePushRegistration({ enabled: true }));
    await waitFor(() => expect(mockRegister).toHaveBeenCalledWith('ExponentPushToken[abc]', 'android'));
  });

  it('never asks for permission at start-up', async () => {
    await hook(() => usePushRegistration({ enabled: true }));
    await waitFor(() => expect(mockRegister).toHaveBeenCalled());
    expect(mockRequestPermission).not.toHaveBeenCalled();
  });

  it('skips when permission is not granted', async () => {
    mockGetPermission.mockResolvedValue({ status: 'undetermined', canAskAgain: true });
    await hook(() => usePushRegistration({ enabled: true }));
    await waitFor(() => expect(mockGetPermission).toHaveBeenCalled());
    expect(mockGetToken).not.toHaveBeenCalled();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('registers when permission is granted in the phone settings and the app returns to the foreground', async () => {
    mockGetPermission.mockResolvedValue({ status: 'denied', canAskAgain: false });
    await hook(() => usePushRegistration({ enabled: true }));
    await waitFor(() => expect(mockGetPermission).toHaveBeenCalled());
    expect(mockRegister).not.toHaveBeenCalled();

    mockGetPermission.mockResolvedValue({ status: 'granted', canAskAgain: true });
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await waitFor(() => expect(mockRegister).toHaveBeenCalledTimes(1));
    focusManager.setFocused(undefined);
  });

  it('skips off-device (emulator, iOS)', async () => {
    mockSupported.mockReturnValue(false);
    await hook(() => usePushRegistration({ enabled: true }));
    expect(mockGetPermission).not.toHaveBeenCalled();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('skips when the switch is off or the area is not signed in', async () => {
    mockGetEnabled.mockResolvedValue(false);
    await hook(() => usePushRegistration({ enabled: true }));
    await hook(() => usePushRegistration({ enabled: false }));
    await waitFor(() => expect(mockGetEnabled).toHaveBeenCalled());
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('survives an API error and does not sign out for a harmless one', async () => {
    mockRegister.mockRejectedValue({ message: 'invalid_token' });
    await hook(() => usePushRegistration({ enabled: true }));
    await waitFor(() => expect(mockRegister).toHaveBeenCalled());
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('signs out when the session is gone', async () => {
    mockRegister.mockRejectedValue({ message: 'not_authenticated' });
    await hook(() => usePushRegistration({ enabled: true }));
    await waitFor(() => expect(mockSignOut).toHaveBeenCalled());
  });

  it('registers again when the device token changes', async () => {
    await hook(() => usePushRegistration({ enabled: true }));
    await waitFor(() => expect(mockAddTokenListener).toHaveBeenCalled());
    await waitFor(() => expect(mockRegister).toHaveBeenCalled());
    mockRegister.mockClear();
    mockGetToken.mockClear();
    await act(async () => mockAddTokenListener.mock.calls[0][0](deviceToken('fcm-new')));
    await waitFor(() => expect(mockRegister).toHaveBeenCalledTimes(1));
    // The token from the event is passed on, so the library does not fetch it (and fire the event) again.
    expect(mockGetToken).toHaveBeenCalledWith(deviceToken('fcm-new'));
  });

  it('does not loop when fetching the token fires the token event, as the library does', async () => {
    // expo-notifications emits "new token" every time the device token is fetched, which
    // getExpoPushTokenAsync does unless it is given one. Capped so a regression cannot hang the test.
    mockGetToken.mockImplementation(async (given?: DeviceToken) => {
      if (!given && mockGetToken.mock.calls.length < 20) {
        mockAddTokenListener.mock.calls.forEach(([listener]) => listener(deviceToken('fcm-1')));
      }
      return 'ExponentPushToken[abc]';
    });
    await hook(() => usePushRegistration({ enabled: true }));
    await waitFor(() => expect(mockRegister).toHaveBeenCalled());
    await act(async () => new Promise<void>((resolve) => setTimeout(resolve, 50)));
    // Once at start, once for the first event.
    expect(mockRegister).toHaveBeenCalledTimes(2);

    // The same token again (sign-out fetches it to remove it) must not register it back.
    mockRegister.mockClear();
    await act(async () => mockAddTokenListener.mock.calls[0][0](deviceToken('fcm-1')));
    expect(mockRegister).not.toHaveBeenCalled();
  });
});

describe('usePushPrompt', () => {
  it('is needed when permission was never decided and the user has not answered', async () => {
    mockGetPermission.mockResolvedValue({ status: 'undetermined', canAskAgain: true });
    const { result } = await hook(() => usePushPrompt({ enabled: true }));
    await waitFor(() => expect(result.current.needed).toBe(true));
  });

  it.each([
    ['already answered', () => mockAnswered.mockReturnValue(true)],
    ['permission granted', () => mockGetPermission.mockResolvedValue({ status: 'granted', canAskAgain: true })],
    ['system will not ask again', () => mockGetPermission.mockResolvedValue({ status: 'denied', canAskAgain: false })],
    ['unsupported device', () => mockSupported.mockReturnValue(false)],
  ])('is not needed: %s', async (_name, arrange) => {
    mockGetPermission.mockResolvedValue({ status: 'undetermined', canAskAgain: true });
    arrange();
    const { result } = await hook(() => usePushPrompt({ enabled: true }));
    await waitFor(() => expect(result.current.isChecking).toBe(false));
    expect(result.current.needed).toBe(false);
  });

  it('does not check outside the signed-in area', async () => {
    const { result } = await hook(() => usePushPrompt({ enabled: false }));
    expect(result.current).toEqual({ needed: false, isChecking: false });
    expect(mockGetPermission).not.toHaveBeenCalled();
  });
});

describe('usePromptAnswer', () => {
  it('enable: asks permission, registers the token, switches on and closes the prompt', async () => {
    const { result, queryClient } = await hook(() => usePromptAnswer());
    queryClient.setQueryData(pushPromptKey('user-1'), true);
    await act(async () => result.current.enable());
    expect(mockRequestPermission).toHaveBeenCalledTimes(1);
    expect(mockSetEnabled).toHaveBeenCalledWith(true);
    expect(mockRegister).toHaveBeenCalledWith('ExponentPushToken[abc]', 'android');
    expect(queryClient.getQueryData(pushEnabledKey('user-1'))).toBe(true);
    expect(mockMark).toHaveBeenCalled();
    expect(queryClient.getQueryData(pushPromptKey('user-1'))).toBe(false);
  });

  it('enable: a refused permission registers nothing but still closes the prompt', async () => {
    mockRequestPermission.mockResolvedValue({ status: 'denied', canAskAgain: false });
    const { result, queryClient } = await hook(() => usePromptAnswer());
    await act(async () => result.current.enable());
    expect(mockRegister).not.toHaveBeenCalled();
    expect(mockSetEnabled).not.toHaveBeenCalled();
    expect(mockMark).toHaveBeenCalled();
    expect(queryClient.getQueryData(pushPromptKey('user-1'))).toBe(false);
  });

  it('later: remembers the choice without asking permission', async () => {
    const { result, queryClient } = await hook(() => usePromptAnswer());
    act(() => result.current.later());
    expect(mockRequestPermission).not.toHaveBeenCalled();
    expect(mockMark).toHaveBeenCalled();
    expect(queryClient.getQueryData(pushPromptKey('user-1'))).toBe(false);
  });
});
