import type { Session } from '@supabase/supabase-js';

export type Area = 'auth' | 'onboarding' | 'worker-setup' | 'app' | 'loading' | 'profile-error';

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

const idleWorkerProfile: WorkerProfileState = { isPending: false, isError: false, data: undefined };

/**
 * Decides which part of the app the user may see (spec 02 section 3.1, spec 03 section 3.2).
 * A signed-in user whose profile row is missing or failed to load never goes to
 * onboarding: the RPC would fail, so they get an error view instead.
 * The worker profile is only consulted when the role is `worker`.
 */
export function resolveArea(
  session: Session | null,
  profile: ProfileState,
  workerProfile: WorkerProfileState = idleWorkerProfile,
): Area {
  if (!session) return 'auth';
  if (!profile.data) {
    if (profile.isPending) return 'loading';
    // Query failed, or it succeeded but the row does not exist.
    return 'profile-error';
  }
  switch (profile.data.role) {
    case null:
      return 'onboarding';
    case 'worker':
      if (workerProfile.data) return 'app';
      if (workerProfile.data === null) return 'worker-setup';
      if (workerProfile.isError) return 'profile-error';
      return 'loading';
    default:
      return 'app';
  }
}
