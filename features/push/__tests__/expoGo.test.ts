/** Expo Go has no remote push: the module must not even be loaded there. */
describe('Expo Go', () => {
  afterEach(() => jest.resetModules());

  function load(inExpoGo: boolean) {
    const loaded = jest.fn();
    jest.resetModules();
    jest.doMock('expo', () => ({ isRunningInExpoGo: () => inExpoGo }));
    jest.doMock('expo-constants', () => ({ __esModule: true, default: {} }));
    jest.doMock('expo-notifications', () => {
      loaded();
      return { marker: true };
    });
    jest.doMock('expo-device', () => ({ isDevice: true }));
    jest.doMock('react-native', () => ({ Platform: { OS: 'android' } }));
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const notifications = require('../notifications') as typeof import('../notifications');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const registration = require('../registration') as typeof import('../registration');
    return { notifications, registration, loaded };
  }

  it('never loads expo-notifications and reports push as unsupported', async () => {
    const { notifications, registration, loaded } = load(true);
    expect(notifications.isExpoGo).toBe(true);
    expect(notifications.getNotifications()).toBeNull();
    expect(registration.isPushSupported()).toBe(false);
    await expect(registration.ensureChannel()).resolves.toBeUndefined();
    expect(() => registration.installForegroundHandler()).not.toThrow();
    expect(loaded).not.toHaveBeenCalled();
  });

  it('loads it in a development build on a real Android device', () => {
    const { notifications, registration, loaded } = load(false);
    expect(notifications.getNotifications()).toEqual({ marker: true });
    expect(registration.isPushSupported()).toBe(true);
    expect(loaded).toHaveBeenCalledTimes(1);
  });
});
