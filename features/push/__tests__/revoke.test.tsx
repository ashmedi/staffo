import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { revocationSettled, revokeDevicePush, useRevokeWhenSignedOut } from '../revoke';

const mockCalls: string[] = [];
const mockAutoRegistration = jest.fn();
const mockUnregister = jest.fn();
jest.mock('expo-notifications', () => ({
  setAutoServerRegistrationEnabledAsync: (enabled: boolean) => mockAutoRegistration(enabled),
  unregisterForNotificationsAsync: () => mockUnregister(),
}));
const mockSupported = jest.fn();
jest.mock('../registration', () => ({ isPushSupported: () => mockSupported() }));

let appStateListener: ((state: AppStateStatus) => void) | undefined;
const mockRemove = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  mockCalls.length = 0;
  appStateListener = undefined;
  mockSupported.mockReturnValue(true);
  mockAutoRegistration.mockImplementation(async () => void mockCalls.push('auto-off'));
  mockUnregister.mockImplementation(async () => void mockCalls.push('unregister'));
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListener = listener;
    return { remove: mockRemove } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
});

describe('revokeDevicePush', () => {
  it('turns off automatic re-registration, then deletes the device registration', async () => {
    await revokeDevicePush();
    expect(mockAutoRegistration).toHaveBeenCalledWith(false);
    expect(mockCalls).toEqual(['auto-off', 'unregister']);
  });

  it('never throws when it fails (offline), and can be tried again', async () => {
    mockUnregister.mockRejectedValueOnce(new Error('SERVICE_NOT_AVAILABLE'));
    await expect(revokeDevicePush()).resolves.toBeUndefined();
    await revokeDevicePush();
    expect(mockUnregister).toHaveBeenCalledTimes(2);
  });

  it('makes registration wait until a running revocation has finished', async () => {
    let finish: () => void = () => undefined;
    mockUnregister.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    const revoking = revokeDevicePush();
    let settled = false;
    void revocationSettled().then(() => (settled = true));
    await act(async () => undefined);
    expect(settled).toBe(false);
    finish();
    await revoking;
    await act(async () => undefined);
    expect(settled).toBe(true);
  });

  it('does nothing where push is not supported', async () => {
    mockSupported.mockReturnValue(false);
    await revokeDevicePush();
    expect(mockUnregister).not.toHaveBeenCalled();
  });
});

describe('useRevokeWhenSignedOut', () => {
  it('does nothing while signed in', async () => {
    await renderHook(() => useRevokeWhenSignedOut(false));
    expect(mockUnregister).not.toHaveBeenCalled();
  });

  it('revokes when signed out, and again when the app returns to the foreground', async () => {
    const { unmount } = await renderHook(() => useRevokeWhenSignedOut(true));
    await act(async () => undefined);
    expect(mockUnregister).toHaveBeenCalledTimes(1);
    await act(async () => appStateListener?.('active'));
    expect(mockUnregister).toHaveBeenCalledTimes(2);
    await unmount();
    expect(mockRemove).toHaveBeenCalled();
  });
});
