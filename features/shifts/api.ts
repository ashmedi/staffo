import { supabase } from '@/lib/supabase';

import {
  shiftListSchema,
  upcomingShiftListSchema,
  type CancelReason,
  type Shift,
  type ShiftScope,
  type UpcomingShift,
} from './schemas';

/** The worker's shifts. `upcoming`: soonest first; `past`: newest first, at most 100. */
export async function listMyShifts(scope: ShiftScope): Promise<Shift[]> {
  const { data, error } = await supabase.rpc('list_my_shifts', { p_scope: scope });
  if (error) throw error;
  return shiftListSchema.parse(data);
}

/** The company's shifts in the next 7 days, with the accepted workers. */
export async function listUpcomingShifts(): Promise<UpcomingShift[]> {
  const { data, error } = await supabase.rpc('list_upcoming_shifts');
  if (error) throw error;
  return upcomingShiftListSchema.parse(data);
}

/** Cancels an accepted shift (either side). The note is stored but never shown to anyone. */
export async function cancelShift(matchId: string, reason: CancelReason, note: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_shift', {
    p_match: matchId,
    p_reason: reason,
    ...(note ? { p_note: note } : {}),
  });
  if (error) throw error;
}
