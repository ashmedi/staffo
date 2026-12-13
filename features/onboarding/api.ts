import { supabase } from '@/lib/supabase';

import { LEGAL_VERSION } from '@/lib/legal';
import type { Role } from './schemas';

/** The only place the role is written: one RPC sets it and records the three consents. */
export async function completeOnboarding(role: Role) {
  const { error } = await supabase.rpc('complete_onboarding', {
    p_role: role,
    p_legal_version: LEGAL_VERSION,
  });
  if (error) throw error;
}
