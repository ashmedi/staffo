import i18n from '@/i18n';

// Tests never talk to Supabase: API modules are mocked per test. This stub only
// keeps lib/env.ts (which requires real env variables) out of the test run.
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

// Deterministic language for assertions (Polish is the reference text).
void i18n.changeLanguage('pl');

// Push (iteration 8): no native module in tests. Individual tests override these mocks.
jest.mock('expo-device', () => ({ isDevice: false }));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(undefined),
  getPermissionsAsync: jest.fn().mockResolvedValue({ status: 'undetermined', canAskAgain: true }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'denied', canAskAgain: false }),
  getExpoPushTokenAsync: jest.fn().mockResolvedValue({ data: 'ExponentPushToken[test]' }),
  addPushTokenListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
  setAutoServerRegistrationEnabledAsync: jest.fn().mockResolvedValue(undefined),
  unregisterForNotificationsAsync: jest.fn().mockResolvedValue(undefined),
}));
// Tests run as a "development build"; the Expo Go case is tested with its own mock.
jest.mock('expo', () => ({ ...jest.requireActual('expo'), isRunningInExpoGo: () => false }));

// Photos (iteration 9): `expo-image` renders as a plain view, so tests can read its props and fire `error`.
jest.mock('expo-image', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return { Image: (props: object) => createElement(View, props) };
});
