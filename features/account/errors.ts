import { isNetworkError } from '@/features/auth/errors';

/** i18n keys for errors of the emailed-code flows (spec 10, section 7). */
export type CodeErrorKey =
  | 'account.errors.codeInvalid'
  | 'account.errors.tooManyRequests'
  | 'common.errors.network'
  | 'common.errors.unknown';

type ErrorLike = { name?: unknown; code?: unknown; status?: unknown; message?: unknown };

export function mapCodeError(error: unknown): CodeErrorKey {
  const e: ErrorLike = typeof error === 'object' && error !== null ? (error as ErrorLike) : {};

  switch (e.code) {
    // Supabase uses the same code for a wrong and for an expired token.
    case 'otp_expired':
      return 'account.errors.codeInvalid';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'account.errors.tooManyRequests';
  }
  if (e.status === 429) return 'account.errors.tooManyRequests';
  if (isNetworkError(e)) return 'common.errors.network';

  if (__DEV__) {
    // Code and status only: never log the full error, which can contain the address.
    console.warn('[account] Unmapped error', { code: e.code, status: e.status });
  }
  return 'common.errors.unknown';
}

/** After the code is accepted: true when the password itself was refused and another one can be tried. */
export function isRefusedPassword(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return code === 'weak_password' || code === 'same_password';
}

export type DeleteErrorKey =
  | 'account.errors.wrongPassword'
  | 'account.errors.deleteFailed'
  | 'account.errors.tooManyRequests'
  | 'common.errors.network'
  | 'common.errors.unknown';

export type DeleteErrorInfo = { key: DeleteErrorKey; signOut?: boolean };

export function mapDeleteError(error: unknown): DeleteErrorInfo {
  const e = (typeof error === 'object' && error !== null ? error : {}) as Record<string, unknown>;
  // Errors of `functions.invoke` carry the HTTP response in `context`.
  const status = (e.context as { status?: unknown } | undefined)?.status ?? e.status;

  if (e.code === 'invalid_credentials') return { key: 'account.errors.wrongPassword' };
  if (e.name === 'FunctionsFetchError' || isNetworkError(e)) return { key: 'common.errors.network' };
  if (status === 401) return { key: 'common.errors.unknown', signOut: true };
  if (status === 429) return { key: 'account.errors.tooManyRequests' };
  if (status === 500) return { key: 'account.errors.deleteFailed' };
  return { key: 'common.errors.unknown' };
}
