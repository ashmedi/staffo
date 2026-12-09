import { isRunningInExpoGo } from 'expo';

/**
 * Expo Go has no remote push (removed in SDK 53): evaluating `expo-notifications` there throws on Android.
 * Same check the library uses itself (`Constants.executionEnvironment` is not reliable here).
 */
export const isExpoGo = isRunningInExpoGo();

type NotificationsModule = typeof import('expo-notifications');

/**
 * The `expo-notifications` module, or `null` in Expo Go. It is loaded lazily, so Expo Go never evaluates it
 * (and never logs its error); development builds get the real module. Everything else in the app goes through here.
 */
export function getNotifications(): NotificationsModule | null {
  if (isExpoGo) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-notifications') as NotificationsModule;
}
