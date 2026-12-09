import { isNetworkError } from '@/features/auth/errors';

export type OnboardingError = 'roleSet' | 'unauthenticated' | 'network' | 'unknown';

type ErrorLike = { code?: unknown; status?: unknown; message?: unknown };

/** Spec 02, section 5. */
export function mapOnboardingError(error: unknown): OnboardingError {
  const e: ErrorLike = typeof error === 'object' && error !== null ? (error as ErrorLike) : {};
  const message = typeof e.message === 'string' ? e.message : '';

  if (message.includes('profile missing or role already set')) return 'roleSet';
  if (
    message.includes('not authenticated') ||
    e.status === 401 ||
    e.code === 'PGRST301' ||
    e.code === 'PGRST303'
  ) {
    return 'unauthenticated';
  }
  if (isNetworkError(e)) return 'network';
  return 'unknown';
}

export const onboardingErrorKey = {
  network: 'common.errors.network',
  unknown: 'common.errors.unknown',
  roleSet: 'common.errors.unknown',
  unauthenticated: 'common.errors.unknown',
} as const satisfies Record<OnboardingError, string>;
