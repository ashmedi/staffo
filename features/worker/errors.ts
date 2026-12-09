import { isNetworkError } from '@/features/auth/errors';

import type { WorkerFormValues } from './schemas';

export type WorkerErrorKey =
  | 'worker.errors.invalidPhone'
  | 'worker.errors.weekdaysRequired'
  | 'worker.errors.dateRequired'
  | 'worker.errors.invalidPositions'
  | 'worker.errors.generic'
  | 'worker.errors.notWorker'
  | 'common.errors.network'
  | 'common.errors.unknown';

export type WorkerErrorInfo = {
  key: WorkerErrorKey;
  /** The user must be signed out (expired session). */
  signOut?: boolean;
  /** Form field and wizard step that contain the problem. */
  field?: keyof WorkerFormValues;
  step?: 1 | 2 | 3 | 4;
};

type ErrorLike = { code?: unknown; status?: unknown; message?: unknown };

const GENERIC_CODES = [
  'invalid_city',
  'invalid_distance',
  'invalid_rate',
  'invalid_weekdays',
  'invalid_status',
  'bio_too_long',
];

/** Spec 03, section 5. The exception message is exactly one of the backend codes. */
export function mapWorkerError(error: unknown): WorkerErrorInfo {
  const e: ErrorLike = typeof error === 'object' && error !== null ? (error as ErrorLike) : {};
  const message = typeof e.message === 'string' ? e.message : '';

  switch (message) {
    case 'invalid_phone':
      return { key: 'worker.errors.invalidPhone', field: 'phone', step: 4 };
    case 'weekdays_required':
      return { key: 'worker.errors.weekdaysRequired', field: 'weekdays', step: 3 };
    case 'date_required':
      return { key: 'worker.errors.dateRequired', field: 'availableFrom', step: 3 };
    case 'invalid_positions':
      return { key: 'worker.errors.invalidPositions', field: 'positions', step: 1 };
    case 'not_a_worker':
      return { key: 'worker.errors.notWorker' };
    case 'not_authenticated':
      return { key: 'common.errors.unknown', signOut: true };
  }
  if (e.status === 401 || e.code === 'PGRST301' || e.code === 'PGRST303') {
    return { key: 'common.errors.unknown', signOut: true };
  }
  if (GENERIC_CODES.includes(message)) {
    // Client validation should block these; the code (not user data) helps debugging.
    if (__DEV__) console.warn('[worker] Unexpected server validation code', message);
    return { key: 'worker.errors.generic' };
  }
  if (isNetworkError(e)) return { key: 'common.errors.network' };
  return { key: 'common.errors.unknown' };
}
