import { supabase } from '@/lib/supabase';

/** The signed-in user's profile. `role` is null until onboarding is finished. */
export async function getMyProfile(userId: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, first_name, role')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}
