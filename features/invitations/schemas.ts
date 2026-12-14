import { z } from 'zod';

import { cooperationTypes } from '@/features/requests/constants';

/** Route param of the invitation details (a match id). Any UUID shape: the id only goes back to the database. */
export const matchIdSchema = z.guid();

/** `cancelled`: the whole request; `*_cancelled`: this accepted shift, by that side. */
export const invitationStatuses = [
  'pending',
  'accepted',
  'declined',
  'withdrawn',
  'expired',
  'cancelled',
  'worker_cancelled',
  'company_cancelled',
] as const;
export type InvitationStatus = (typeof invitationStatuses)[number];

export const myInvitationSchema = z.object({
  match_id: z.string().min(1),
  status: z.enum(invitationStatuses),
  expires_at: z.string(),
  created_at: z.string(),
  responded_at: z.string().nullable(),
  /** Why the shift was cancelled (a reason code). The private note is never returned. */
  cancel_reason: z.string().nullable(),
  cancelled_at: z.string().nullable(),
  request: z.object({
    id: z.string().min(1),
    position_id: z.number().int(),
    cooperation: z.enum(cooperationTypes),
    starts_at: z.string(),
    ends_at: z.string().nullable(),
    rate: z.number(),
  }),
  company: z.object({ name: z.string() }),
  location: z.object({ name: z.string(), address: z.string(), city: z.string() }),
});
export const myInvitationListSchema = z.array(myInvitationSchema);
export type MyInvitation = z.infer<typeof myInvitationSchema>;

/** A person to call after accepting: the company's members (for the worker). */
export const contactSchema = z.object({
  role: z.enum(['employer', 'worker']),
  first_name: z.string(),
  phone: z.string(),
});
export const contactListSchema = z.array(contactSchema);
export type Contact = z.infer<typeof contactSchema>;
