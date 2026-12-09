import { isNetworkError } from '@/features/auth/errors';

export type PushErrorInfo = {
  key: 'common.errors.network' | 'common.errors.unknown';
  /** Session is gone: sign the user out, as everywhere else. */
  signOut?: true;
  /** Registration problems that are logged by code and otherwise ignored. */
  skip?: true;
  code?: string;
};

type ErrorLike = { code?: unknown; status?: unknown; message?: unknown };

/** Spec 08, section 7. Push problems never block normal work. */
export function mapPushError(error: unknown): PushErrorInfo {
  const e: ErrorLike = typeof error === 'object' && error !== null ? (error as ErrorLike) : {};
  const message = typeof e.message === 'string' ? e.message : '';

  if (message.includes('not_authenticated') || e.status === 401 || e.code === 'PGRST301' || e.code === 'PGRST303') {
    return { key: 'common.errors.unknown', signOut: true };
  }
  if (message.includes('invalid_token')) return { key: 'common.errors.unknown', skip: true, code: 'invalid_token' };
  if (message.includes('invalid_platform'))
    return {
      key: 'common.errors.unknown',
      skip: true,
      code: 'invalid_platform',
    };
  if (message.includes('invalid_value')) return { key: 'common.errors.unknown', code: 'invalid_value' };
  if (isNetworkError(e)) return { key: 'common.errors.network' };
  return { key: 'common.errors.unknown' };
}
