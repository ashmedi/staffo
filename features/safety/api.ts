import { supabase } from '@/lib/supabase';

import { blocksSchema, type ReportReason } from './schemas';

export async function blockWorker(workerId: string) {
  const { error } = await supabase.rpc('block_worker', { p_worker: workerId });
  if (error) throw error;
}

export async function unblockWorker(workerId: string) {
  const { error } = await supabase.rpc('unblock_worker', { p_worker: workerId });
  if (error) throw error;
}

export async function blockCompany(matchId: string) {
  const { error } = await supabase.rpc('block_company', { p_match: matchId });
  if (error) throw error;
}

export async function unblockCompany(companyId: string) {
  const { error } = await supabase.rpc('unblock_company', { p_company: companyId });
  if (error) throw error;
}

export async function listMyBlocks() {
  const { data, error } = await supabase.rpc('list_my_blocks');
  if (error) throw error;
  return blocksSchema.parse(data);
}

export async function reportWorker(workerId: string, reason: ReportReason, details: string) {
  const { error } = await supabase.rpc('report_worker', {
    p_worker: workerId,
    p_reason: reason,
    p_details: details || undefined,
  });
  if (error) throw error;
}

export async function reportCompany(matchId: string, reason: ReportReason, details: string) {
  const { error } = await supabase.rpc('report_company', {
    p_match: matchId,
    p_reason: reason,
    p_details: details || undefined,
  });
  if (error) throw error;
}
