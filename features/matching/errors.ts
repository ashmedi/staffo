import { isNetworkError } from '@/features/auth/errors';

export type MatchingErrorKey =
  | 'matching.errors.workerNotAvailable'
  | 'matching.errors.alreadyInvited'
  | 'matching.errors.invitationLimit'
  | 'matching.errors.notOpen'
  | 'matching.errors.notPending'
  | 'matching.errors.notFound'
  | 'matching.errors.notVerified'
  | 'common.errors.network'
  | 'common.errors.unknown';

export type MatchingErrorInfo = {
  key: MatchingErrorKey;
  signOut?: boolean;
  refetchCompany?: boolean;
  /** Refetch the list of matching workers. */
  refetchWorkers?: boolean;
  refetchInvitations?: boolean;
  /** The request is no longer open: refetch it and show the "no longer open" state. */
  notOpen?: boolean;
  /** The request or invitation does not exist: go back to the requests list. */
  notFound?: boolean;
};

type ErrorLike = { code?: unknown; status?: unknown; message?: unknown };

/** Spec 06, section 5. The exception message is exactly one of the backend codes. */
export function mapMatchingError(error: unknown): MatchingErrorInfo {
  const e: ErrorLike = typeof error === 'object' && error !== null ? (error as ErrorLike) : {};
  const message = typeof e.message === 'string' ? e.message : '';

  switch (message) {
    case 'worker_not_available':
      return { key: 'matching.errors.workerNotAvailable', refetchWorkers: true };
    case 'already_invited':
      return { key: 'matching.errors.alreadyInvited', refetchWorkers: true, refetchInvitations: true };
    case 'invitation_limit':
      return { key: 'matching.errors.invitationLimit' };
    case 'not_open':
      return { key: 'matching.errors.notOpen', notOpen: true };
    case 'not_pending':
      return { key: 'matching.errors.notPending', refetchInvitations: true };
    case 'request_not_found':
    case 'match_not_found':
      return { key: 'matching.errors.notFound', notFound: true };
    case 'company_not_verified':
      return { key: 'matching.errors.notVerified', refetchCompany: true };
    case 'not_authenticated':
      return { key: 'common.errors.unknown', signOut: true };
  }
  if (e.status === 401 || e.code === 'PGRST301' || e.code === 'PGRST303') {
    return { key: 'common.errors.unknown', signOut: true };
  }
  if (isNetworkError(e)) return { key: 'common.errors.network' };
  return { key: 'common.errors.unknown' };
}
