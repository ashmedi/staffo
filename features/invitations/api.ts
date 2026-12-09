import { supabase } from '@/lib/supabase';

import { contactListSchema, myInvitationListSchema, myInvitationSchema, type Contact, type MyInvitation } from './schemas';

/** Invitations sent to the caller by companies: newest first, at most 100. */
export async function listMyInvitations(): Promise<MyInvitation[]> {
  const { data, error } = await supabase.rpc('list_my_invitations');
  if (error) throw error;
  return myInvitationListSchema.parse(data);
}

/** One invitation, or null when it does not exist or is not the caller's. */
export async function getMyInvitation(id: string): Promise<MyInvitation | null> {
  const { data, error } = await supabase.rpc('get_my_invitation', { p_match: id });
  if (error) throw error;
  if (data === null) return null;
  return myInvitationSchema.parse(data);
}

/** Final: an answer cannot be changed. */
export async function respondMatch(id: string, accept: boolean): Promise<void> {
  const { error } = await supabase.rpc('respond_match', { p_match: id, p_accept: accept });
  if (error) throw error;
}

/** Contacts of an accepted match (the employer's people, for the worker). Phone numbers: never log them. */
export async function getMatchContacts(id: string): Promise<Contact[]> {
  const { data, error } = await supabase.rpc('get_match_contacts', { p_match: id });
  if (error) throw error;
  return contactListSchema.parse(data);
}
