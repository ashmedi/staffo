import type { Database } from '@/types/database';
import { supabase } from '@/lib/supabase';

import { formToRegisterParams, formToUpdateParams } from './mappers';
import { companyResponseSchema, type CompanyFormValues, type CompanyResponse } from './schemas';

type Functions = Database['public']['Functions'];

/** The caller's company, or null when none exists yet. */
export async function getMyCompany(): Promise<CompanyResponse | null> {
  const { data, error } = await supabase.rpc('get_my_company');
  if (error) throw error;
  if (data === null) return null;
  return companyResponseSchema.parse(data);
}

/** Creates the company, the owner membership, the first venue and the phone in one transaction. */
export async function registerCompany(values: CompanyFormValues): Promise<string> {
  const { data, error } = await supabase.rpc('register_company', formToRegisterParams(values));
  if (error) throw error;
  return data;
}

export async function updateMyCompany({ values, locationId }: { values: CompanyFormValues; locationId: string }) {
  const params: Functions['update_my_company']['Args'] = formToUpdateParams(values, locationId);
  const { error } = await supabase.rpc('update_my_company', params);
  if (error) throw error;
}
