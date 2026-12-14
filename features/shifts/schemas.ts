import { z } from 'zod';

import { myInvitationSchema } from '@/features/invitations/schemas';
import { requestSchema } from '@/features/requests/schemas';

/** Reasons `cancel_shift` accepts, per side. A reason from the other list is `invalid_reason`. */
export const cancelReasons = {
  worker: ['sick', 'other_job', 'personal', 'transport', 'other'],
  company: ['plans_changed', 'no_longer_needed', 'other'],
} as const;
export type CancelSide = keyof typeof cancelReasons;
export type CancelReason = (typeof cancelReasons)[CancelSide][number];

export const NOTE_MAX_LENGTH = 300;

/** The cancel dialog: a reason from the caller's list and an optional, private note. */
export const cancelShiftSchema = (side: CancelSide) =>
  z.object({
    reason: z.enum(cancelReasons[side]),
    note: z.string().trim().max(NOTE_MAX_LENGTH),
  });

export const shiftPhases = ['upcoming', 'in_progress', 'ended'] as const;

/** One item of `list_my_shifts`: an invitation object plus the phase of the shift. */
export const shiftSchema = myInvitationSchema.extend({ phase: z.enum(shiftPhases) });
export const shiftListSchema = z.array(shiftSchema);
export type Shift = z.infer<typeof shiftSchema>;
export type ShiftScope = 'upcoming' | 'past';

/** One item of `list_upcoming_shifts` (employer). No phone numbers. */
export const upcomingShiftSchema = z.object({
  request: requestSchema,
  phase: z.enum(['upcoming', 'in_progress']),
  accepted: z.array(z.object({ match_id: z.string().min(1), worker_id: z.string().min(1), first_name: z.string() })),
  missing: z.number().int().nonnegative(),
});
export const upcomingShiftListSchema = z.array(upcomingShiftSchema);
export type UpcomingShift = z.infer<typeof upcomingShiftSchema>;
