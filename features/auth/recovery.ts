/**
 * Set while a password reset has a session but no new password yet. It is stored, so closing the
 * app at that moment does not let the user in: the next start signs them out.
 */
const KEY = 'auth.recovery';

export const recoveryFlag = {
  isSet(): boolean {
    try {
      return localStorage.getItem(KEY) !== null;
    } catch {
      return false;
    }
  },
  set(on: boolean): void {
    try {
      if (on) localStorage.setItem(KEY, '1');
      else localStorage.removeItem(KEY);
    } catch {
      // Without storage the in-memory state still guards the running app.
    }
  },
};
