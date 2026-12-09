import { supabase } from '@/lib/supabase';

import {
  invitationListSchema,
  requestContactListSchema,
  searchWorkersSchema,
  type Invitation,
  type RequestContact,
  type SearchWorker,
} from './schemas';

/** Up to 50 workers matching an open request. No phone numbers, surnames or distances. */
export async function searchWorkers(requestId: string): Promise<SearchWorker[]> {
  const { data, error } = await supabase.rpc('search_workers', { p_request: requestId });
  if (error) throw error;
  return searchWorkersSchema.parse(data);
}

/** Creates a pending invitation. Returns the match id. */
export async function inviteWorker(requestId: string, workerId: string): Promise<string> {
  const { data, error } = await supabase.rpc('invite_worker', { p_request: requestId, p_worker: workerId });
  if (error) throw error;
  return data;
}

export async function dismissWorker(requestId: string, workerId: string): Promise<void> {
  const { error } = await supabase.rpc('dismiss_worker', { p_request: requestId, p_worker: workerId });
  if (error) throw error;
}

export async function withdrawInvitation(matchId: string): Promise<void> {
  const { error } = await supabase.rpc('withdraw_invitation', { p_match: matchId });
  if (error) throw error;
}

/** Phone numbers of the workers who accepted. Empty for a cancelled request. Never log them. */
export async function listRequestContacts(requestId: string): Promise<RequestContact[]> {
  const { data, error } = await supabase.rpc('list_request_contacts', { p_request: requestId });
  if (error) throw error;
  return requestContactListSchema.parse(data);
}

export async function listRequestInvitations(requestId: string): Promise<Invitation[]> {
  const { data, error } = await supabase.rpc('list_request_invitations', { p_request: requestId });
  if (error) throw error;
  return invitationListSchema.parse(data);
}
