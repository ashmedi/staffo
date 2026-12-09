import { supabase } from '@/lib/supabase';

/** Active cities (row-level security hides inactive ones). */
export async function getCities() {
  const { data, error } = await supabase.from('cities').select('id, name').order('id');
  if (error) throw error;
  return data;
}

/** Positions of active industries only. */
export async function getPositions() {
  const { data, error } = await supabase
    .from('positions')
    .select('id, slug, name, industries!inner(is_active)')
    .eq('industries.is_active', true)
    .order('id');
  if (error) throw error;
  return data.map(({ id, slug, name }) => ({ id, slug, name }));
}
