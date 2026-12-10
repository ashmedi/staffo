import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getNotifications } from './notifications';
import { isPushSupported } from './registration';

let running: Promise<void> | null = null;

/**
 * Stops this phone receiving pushes without needing a session: it deletes the Firebase registration,
 * so tokens stored for any earlier account stop working. This covers what `unregister_push_token`
 * cannot: an expired or revoked session, and signing out offline. The next sign-in registers again.
 * Never throws; offline it fails and is tried again later.
 */
export function revokeDevicePush(): Promise<void> {
  const Notifications = getNotifications();
  if (!Notifications || !isPushSupported()) return Promise.resolve();

  running ??= (async () => {
    // First, otherwise the library sends the next Firebase token to Expo and pushes resume.
    await Notifications.setAutoServerRegistrationEnabledAsync(false);
    await Notifications.unregisterForNotificationsAsync();
  })()
    .catch(() => undefined)
    .finally(() => {
      running = null;
    });
  return running;
}

/** Registration waits for this, so a revocation still running cannot delete the new token. */
export function revocationSettled(): Promise<void> {
  return running ?? Promise.resolve();
}

/** While signed out: revoke now, and again whenever the app returns to the foreground. */
export function useRevokeWhenSignedOut(signedOut: boolean): void {
  useEffect(() => {
    if (!signedOut) return;
    void revokeDevicePush();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void revokeDevicePush();
    });
    return () => subscription.remove();
  }, [signedOut]);
}
