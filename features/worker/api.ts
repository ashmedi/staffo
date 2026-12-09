import type { Database } from '@/types/database';
import { supabase } from '@/lib/supabase';

import { formToRpcParams } from './mappers';
import { workerProfileResponseSchema, type WorkerFormValues, type WorkerProfileResponse } from './schemas';

/** The caller's worker profile, or null when none exists yet. */
export async function getMyWorkerProfile(): Promise<WorkerProfileResponse | null> {
  const { data, error } = await supabase.rpc('get_my_worker_profile');
  if (error) throw error;
  if (data === null) return null;
  return workerProfileResponseSchema.parse(data);
}

/** Creates or replaces the whole profile. The only way worker data is written (besides visibility). */
export async function saveWorkerProfile(values: WorkerFormValues) {
  // The generated types mark nullable parameters as required; the function accepts null for them.
  const params = formToRpcParams(values) as unknown as Database['public']['Functions']['save_worker_profile']['Args'];
  const { error } = await supabase.rpc('save_worker_profile', params);
  if (error) throw error;
}

export async function confirmAvailability() {
  const { error } = await supabase.rpc('confirm_availability');
  if (error) throw error;
}

/** The one direct write the client may do on worker tables. */
export async function setVisibility(userId: string, isVisible: boolean) {
  const { error } = await supabase.from('worker_profiles').update({ is_visible: isVisible }).eq('user_id', userId);
  if (error) throw error;
}
