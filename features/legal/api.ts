import { LEGAL_VERSION, legalDocs } from '@/lib/legal';
import { supabase } from '@/lib/supabase';

/** True when the user has accepted the current terms and privacy policy (row level security: own rows only). */
export async function getLegalAcceptance(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('consents')
    .select('kind')
    .eq('user_id', userId)
    .eq('version', LEGAL_VERSION)
    .in('kind', [...legalDocs]);
  if (error) throw error;
  return legalDocs.every((doc) => data.some((row) => row.kind === doc));
}

export async function acceptLegal() {
  const { error } = await supabase.rpc('accept_legal', { p_legal_version: LEGAL_VERSION });
  if (error) throw error;
}
