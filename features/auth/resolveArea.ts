import type { Session } from '@supabase/supabase-js';

export type Area = 'auth' | 'onboarding' | 'app' | 'loading' | 'profile-error';

export type ProfileState = {
  isPending: boolean;
  isError: boolean;
  data: { role: string | null } | null | undefined;
};

/**
 * Decides which part of the app the user may see (spec 02, section 3.1).
 * A signed-in user whose profile row is missing or failed to load never goes to
 * onboarding: the RPC would fail, so they get an error view instead.
 */
export function resolveArea(session: Session | null, profile: ProfileState): Area {
  if (!session) return 'auth';
  if (profile.data) return profile.data.role ? 'app' : 'onboarding';
  if (profile.isPending) return 'loading';
  // Query failed, or it succeeded but the row does not exist.
  return 'profile-error';
}
