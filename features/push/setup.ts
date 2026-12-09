import { ensureChannel, installForegroundHandler } from './registration';

/** Foreground banner and the Android channel; once at app start, before any permission prompt. */
export function initPush(): void {
  try {
    installForegroundHandler();
    void ensureChannel().catch(() => undefined);
  } catch {
    // An environment without the native module (for example Expo Go on Android) must not crash the app.
  }
}
