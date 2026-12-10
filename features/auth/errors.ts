/** i18n keys for errors coming back from Supabase Auth (spec 01, section 5). */
export type AuthErrorKey =
  | 'auth.errors.invalidCredentials'
  | 'auth.errors.emailTaken'
  | 'auth.errors.weakPassword'
  | 'auth.errors.rateLimited'
  | 'common.errors.network'
  | 'common.errors.unknown';

type ErrorLike = { name?: unknown; code?: unknown; status?: unknown; message?: unknown };

const NETWORK_MESSAGE = /network request failed|failed to fetch|network ?error|load failed/i;

export function isNetworkError(e: ErrorLike): boolean {
  if (e.name === 'AuthRetryableFetchError') return true;
  return typeof e.message === 'string' && NETWORK_MESSAGE.test(e.message);
}

/** The backend no longer accepts the session: retrying cannot help, the user has to sign in again. */
export function isSessionError(error: unknown): boolean {
  const e: ErrorLike = typeof error === 'object' && error !== null ? (error as ErrorLike) : {};
  return e.message === 'not_authenticated' || e.status === 401 || e.code === 'PGRST301' || e.code === 'PGRST303';
}

export function mapAuthError(error: unknown): AuthErrorKey {
  const e: ErrorLike = typeof error === 'object' && error !== null ? (error as ErrorLike) : {};

  switch (e.code) {
    case 'invalid_credentials':
      return 'auth.errors.invalidCredentials';
    case 'user_already_exists':
    case 'email_exists':
      return 'auth.errors.emailTaken';
    case 'weak_password':
      return 'auth.errors.weakPassword';
    case 'over_request_rate_limit':
      return 'auth.errors.rateLimited';
  }
  if (e.status === 429) return 'auth.errors.rateLimited';
  if (isNetworkError(e)) return 'common.errors.network';

  if (__DEV__) {
    // Code and status only: never log the full error, which can contain request data.
    console.warn('[auth] Unmapped error', { code: e.code, status: e.status });
  }
  return 'common.errors.unknown';
}
