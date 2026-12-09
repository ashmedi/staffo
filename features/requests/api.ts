import { supabase } from '@/lib/supabase';

import { formToRpcParams } from './mappers';
import { requestListSchema, requestSchema, type MyRequest, type RequestFormValues } from './schemas';

/** The 200 most recent requests of the caller's company. */
export async function listMyRequests(): Promise<MyRequest[]> {
  const { data, error } = await supabase.rpc('list_my_requests');
  if (error) throw error;
  return requestListSchema.parse(data);
}

/** One request, or null when it does not exist or belongs to another company. */
export async function getMyRequest(id: string): Promise<MyRequest | null> {
  const { data, error } = await supabase.rpc('get_my_request', { p_request: id });
  if (error) throw error;
  if (data === null) return null;
  return requestSchema.parse(data);
}

/** Creates a request at the company's first venue. Returns the new id. */
export async function createRequest(values: RequestFormValues): Promise<string> {
  const params = formToRpcParams(values);
  // The generated types mark the nullable end as required; the function accepts null.
  const { data, error } = await supabase.rpc('create_request', params as typeof params & { p_ends_at: string });
  if (error) throw error;
  return data;
}

export async function cancelRequest(id: string) {
  const { error } = await supabase.rpc('cancel_request', { p_request: id });
  if (error) throw error;
}

export async function markRequestFilled(id: string) {
  const { error } = await supabase.rpc('mark_request_filled', { p_request: id });
  if (error) throw error;
}
