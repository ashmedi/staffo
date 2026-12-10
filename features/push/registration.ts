import Constants from 'expo-constants';
import * as Device from 'expo-device';
import type { DevicePushToken } from 'expo-notifications';
import { Platform } from 'react-native';

import { getNotifications, isExpoGo } from './notifications';

/** The only module that talks to `expo-notifications` for permission, channel and token. */

export const ANDROID_CHANNEL_ID = 'default';

/** Callers check `isPushSupported()` first; reaching this in Expo Go is a bug. */
function notifications() {
  const module = getNotifications();
  if (!module) throw new Error('expo-notifications is not available in Expo Go (use a development build).');
  return module;
}

/** Android development builds on a real device only: not Expo Go, iOS or emulators without Google services. */
export function isPushSupported(): boolean {
  return Platform.OS === 'android' && Device.isDevice && !isExpoGo;
}

export type PermissionState = {
  status: 'granted' | 'denied' | 'undetermined';
  /** False once the system will not show the prompt any more (the user must use the phone settings). */
  canAskAgain: boolean;
};

function toState(p: { status: string; canAskAgain: boolean }): PermissionState {
  const status = p.status === 'granted' ? 'granted' : p.status === 'denied' ? 'denied' : 'undetermined';
  return { status, canAskAgain: p.canAskAgain };
}

export async function getPermission(): Promise<PermissionState> {
  return toState(await notifications().getPermissionsAsync());
}

/** Android 13+ shows the prompt only after a channel exists. */
export async function requestPermission(): Promise<PermissionState> {
  await ensureChannel();
  return toState(await notifications().requestPermissionsAsync());
}

export async function ensureChannel(): Promise<void> {
  const module = getNotifications();
  if (!module || Platform.OS !== 'android') return;
  await module.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
    name: 'Staffo',
    importance: module.AndroidImportance.HIGH,
  });
}

/** The Expo project id, or a clear developer error when it is missing. */
export function getProjectId(): string {
  const id = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (typeof id !== 'string' || id.length === 0) {
    throw new Error('Missing EAS projectId: run `eas init` (extra.eas.projectId in app.json).');
  }
  return id;
}

/**
 * The Expo push token of this device. Never log it.
 * Without `devicePushToken` the library fetches it, which fires the token listener: always pass it
 * when calling from that listener, or the two call each other forever.
 */
export async function getPushToken(devicePushToken?: DevicePushToken): Promise<string> {
  const { data } = await notifications().getExpoPushTokenAsync({
    projectId: getProjectId(),
    devicePushToken,
  });
  return data;
}

/** Shows a banner while the app is open. Call once at start-up. */
export function installForegroundHandler(): void {
  getNotifications()?.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}
