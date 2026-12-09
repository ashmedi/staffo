import { isNetworkError } from '@/features/auth/errors';

import type { RequestFormValues } from './schemas';

export type RequestErrorKey =
  | 'requests.errors.startInvalid'
  | 'requests.errors.endInvalid'
  | 'requests.errors.invalidRate'
  | 'requests.errors.invalidHeadcount'
  | 'requests.errors.notVerified'
  | 'requests.errors.notOpen'
  | 'requests.errors.generic'
  | 'common.errors.network'
  | 'common.errors.unknown';

export type RequestErrorInfo = {
  key: RequestErrorKey;
  /** The user must be signed out (expired session). */
  signOut?: boolean;
  /** The company is not verified (any more): refetch it and let the route guard navigate. */
  refetchCompany?: boolean;
  /** The request does not exist: show the "not found" view. */
  notFound?: boolean;
  /** The request changed in the meantime: refetch it. */
  refetchRequest?: boolean;
  /** Form field that contains the problem. */
  field?: keyof RequestFormValues;
};

type ErrorLike = { code?: unknown; status?: unknown; message?: unknown };

const GENERIC_CODES = ['no_company', 'no_location', 'invalid_position', 'invalid_cooperation', 'invalid_experience'];

/** Spec 05, section 5. The exception message is exactly one of the backend codes. */
export function mapRequestError(error: unknown): RequestErrorInfo {
  const e: ErrorLike = typeof error === 'object' && error !== null ? (error as ErrorLike) : {};
  const message = typeof e.message === 'string' ? e.message : '';

  switch (message) {
    case 'start_in_past':
    case 'start_too_far':
      return { key: 'requests.errors.startInvalid', field: 'startDate' };
    case 'end_required':
    case 'invalid_end':
      return { key: 'requests.errors.endInvalid', field: 'endTime' };
    case 'invalid_rate':
      return { key: 'requests.errors.invalidRate', field: 'rate' };
    case 'invalid_headcount':
      return { key: 'requests.errors.invalidHeadcount', field: 'headcount' };
    case 'company_not_verified':
      return { key: 'requests.errors.notVerified', refetchCompany: true };
    case 'request_not_found':
      return { key: 'requests.errors.generic', notFound: true };
    case 'not_open':
      return { key: 'requests.errors.notOpen', refetchRequest: true };
    case 'not_authenticated':
      return { key: 'common.errors.unknown', signOut: true };
  }
  if (e.status === 401 || e.code === 'PGRST301' || e.code === 'PGRST303') {
    return { key: 'common.errors.unknown', signOut: true };
  }
  if (GENERIC_CODES.includes(message)) {
    // The code (not user data) helps debugging.
    if (__DEV__) console.warn('[requests] Unexpected server code', message);
    return { key: 'requests.errors.generic' };
  }
  if (isNetworkError(e)) return { key: 'common.errors.network' };
  return { key: 'common.errors.unknown' };
}
