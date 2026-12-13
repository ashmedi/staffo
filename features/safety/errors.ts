import { isNetworkError, isSessionError } from '@/features/auth/errors';

export type SafetyErrorKey =
  | 'safety.errors.reportLimit'
  | 'safety.errors.invalid'
  | 'safety.errors.notFound'
  | 'common.errors.network'
  | 'common.errors.unknown';

export type SafetyErrorInfo = { key: SafetyErrorKey; signOut?: boolean; notFound?: boolean };

/** Spec 10, section 7. The backend raises its code as the error message. */
export function mapSafetyError(error: unknown): SafetyErrorInfo {
  const e = (typeof error === 'object' && error !== null ? error : {}) as Record<string, unknown>;
  if (isSessionError(error)) return { key: 'common.errors.unknown', signOut: true };

  switch (e.message) {
    case 'report_limit':
      return { key: 'safety.errors.reportLimit' };
    case 'invalid_reason':
    case 'details_too_long':
      return { key: 'safety.errors.invalid' };
    case 'worker_not_found':
    case 'match_not_found':
    case 'company_not_found':
    case 'profile_not_found':
      return { key: 'safety.errors.notFound', notFound: true };
  }
  return { key: isNetworkError(e) ? 'common.errors.network' : 'common.errors.unknown' };
}
