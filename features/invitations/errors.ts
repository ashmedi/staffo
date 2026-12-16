import { isNetworkError } from '@/features/auth/errors';

export type InvitationErrorKey =
  | 'invitations.expiredOrGone'
  | 'invitations.errors.requestNotOpen'
  | 'invitations.errors.overlap'
  | 'invitations.errors.notVerified'
  | 'invitations.errors.notFound'
  | 'invitations.errors.contactUnavailable'
  | 'common.errors.network'
  | 'common.errors.unknown';

export type InvitationErrorInfo = {
  key: InvitationErrorKey;
  signOut?: boolean;
  /** The state changed on the server: refetch the invitation (and the list). */
  refetch?: boolean;
  /** The invitation does not exist (for this user): go back to the home list. */
  notFound?: boolean;
  /** The contact is gone (for example the request was cancelled): hide the contact card. */
  hideContact?: boolean;
};

type ErrorLike = { code?: unknown; status?: unknown; message?: unknown };

/** Spec 07, section 5. The exception message is exactly one of the backend codes. */
export function mapInvitationError(error: unknown): InvitationErrorInfo {
  const e: ErrorLike = typeof error === 'object' && error !== null ? (error as ErrorLike) : {};
  const message = typeof e.message === 'string' ? e.message : '';

  switch (message) {
    // Since spec 12 an invitation expired by the scheduled job answers `not_pending`: same message.
    case 'invitation_expired':
      return { key: 'invitations.expiredOrGone', refetch: true };
    case 'request_not_open':
      return { key: 'invitations.errors.requestNotOpen', refetch: true };
    case 'overlap':
      return { key: 'invitations.errors.overlap' };
    case 'not_pending':
      return { key: 'invitations.expiredOrGone', refetch: true };
    case 'company_not_verified':
      return { key: 'invitations.errors.notVerified', refetch: true };
    case 'match_not_found':
    case 'request_not_found':
      return { key: 'invitations.errors.notFound', notFound: true };
    case 'contact_unavailable':
      return { key: 'invitations.errors.contactUnavailable', refetch: true, hideContact: true };
    case 'invalid_answer':
      // A bug in the app, not something the user can fix.
      return { key: 'common.errors.unknown' };
    case 'not_authenticated':
      return { key: 'common.errors.unknown', signOut: true };
  }
  if (e.status === 401 || e.code === 'PGRST301' || e.code === 'PGRST303') {
    return { key: 'common.errors.unknown', signOut: true };
  }
  if (isNetworkError(e)) return { key: 'common.errors.network' };
  return { key: 'common.errors.unknown' };
}
