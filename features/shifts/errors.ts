import { isNetworkError } from '@/features/auth/errors';

export type ShiftErrorKey =
  | 'cancel.errors.notAccepted'
  | 'cancel.errors.shiftNotActive'
  | 'cancel.errors.notFound'
  | 'cancel.errors.invalidReason'
  | 'cancel.errors.noteTooLong'
  | 'common.errors.network'
  | 'common.errors.unknown';

export type ShiftErrorInfo = {
  key: ShiftErrorKey;
  signOut?: boolean;
  /** The shift can no longer be cancelled: close the dialog, the refreshed screen shows why. */
  gone?: boolean;
};

type ErrorLike = { code?: unknown; status?: unknown; message?: unknown };

/** Spec 11, section 8. The exception message is exactly one of the backend codes. */
export function mapShiftError(error: unknown): ShiftErrorInfo {
  const e: ErrorLike = typeof error === 'object' && error !== null ? (error as ErrorLike) : {};

  switch (e.message) {
    case 'not_accepted':
      return { key: 'cancel.errors.notAccepted', gone: true };
    case 'shift_not_active':
      return { key: 'cancel.errors.shiftNotActive', gone: true };
    case 'match_not_found':
      return { key: 'cancel.errors.notFound', gone: true };
    case 'invalid_reason':
      return { key: 'cancel.errors.invalidReason' };
    case 'note_too_long':
      return { key: 'cancel.errors.noteTooLong' };
    case 'not_authenticated':
      return { key: 'common.errors.unknown', signOut: true };
  }
  if (e.status === 401 || e.code === 'PGRST301' || e.code === 'PGRST303') {
    return { key: 'common.errors.unknown', signOut: true };
  }
  if (isNetworkError(e)) return { key: 'common.errors.network' };
  return { key: 'common.errors.unknown' };
}
