import type { Session } from '@supabase/supabase-js';

export type Area =
  | 'auth'
  | 'onboarding'
  | 'worker-setup'
  | 'employer-setup'
  | 'awaiting-verification'
  | 'legal-update'
  | 'recovery'
  | 'app'
  | 'loading'
  | 'profile-error';

export type ProfileState = {
  isPending: boolean;
  isError: boolean;
  data: { role: string | null } | null | undefined;
};

/** State of `get_my_worker_profile()`: data is null when the worker has no profile yet. */
export type WorkerProfileState = {
  isPending: boolean;
  isError: boolean;
  data: object | null | undefined;
};

/** State of `get_my_company()`: data is null when the employer has no company yet. */
export type CompanyState = {
  isPending: boolean;
  isError: boolean;
  data: { is_verified: boolean } | null | undefined;
};

/** Whether the current terms and privacy policy are accepted (spec 10, section 4.3). */
export type LegalState = {
  isPending: boolean;
  isError: boolean;
  data: boolean | undefined;
};

const accepted: LegalState = { isPending: false, isError: false, data: true };
const idleWorkerProfile: WorkerProfileState = { isPending: false, isError: false, data: undefined };
const idleCompany: CompanyState = { isPending: false, isError: false, data: undefined };

/**
 * Decides which part of the app the user may see (spec 02 section 3.1, spec 03 section 3.2).
 * A signed-in user whose profile row is missing or failed to load never goes to
 * onboarding: the RPC would fail, so they get an error view instead.
 * The worker profile is only consulted for workers, the company only for employers (spec 04).
 */
export function resolveArea(
  session: Session | null,
  profile: ProfileState,
  workerProfile: WorkerProfileState = idleWorkerProfile,
  company: CompanyState = idleCompany,
  legal: LegalState = accepted,
  isRecovering = false,
): Area {
  if (!session) return 'auth';
  if (isRecovering) return 'recovery';
  if (!profile.data) {
    if (profile.isPending) return 'loading';
    // Query failed, or it succeeded but the row does not exist.
    return 'profile-error';
  }
  // Without a role the consents are recorded by onboarding itself.
  if (profile.data.role !== null && legal.data !== true) {
    if (legal.data === false) return 'legal-update';
    return legal.isError ? 'profile-error' : 'loading';
  }
  switch (profile.data.role) {
    case null:
      return 'onboarding';
    case 'worker':
      if (workerProfile.data) return 'app';
      if (workerProfile.data === null) return 'worker-setup';
      if (workerProfile.isError) return 'profile-error';
      return 'loading';
    case 'employer':
      if (company.data) return company.data.is_verified ? 'app' : 'awaiting-verification';
      if (company.data === null) return 'employer-setup';
      if (company.isError) return 'profile-error';
      return 'loading';
    default:
      return 'app';
  }
}
