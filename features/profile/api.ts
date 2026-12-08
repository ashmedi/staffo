import { supabase } from '@/lib/supabase';

export async function getProfile(userId: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select('first_name')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}
