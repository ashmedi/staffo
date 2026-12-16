import { supabase } from '@/lib/supabase';

import type { Language } from '@/i18n';

/** Stores the language of the push texts (spec 12). */
export async function setLanguage(language: Language) {
  const { error } = await supabase.rpc('set_language', { p_language: language });
  if (error) throw error;
}
