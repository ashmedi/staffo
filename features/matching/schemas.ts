import { z } from 'zod';

import { statuses } from '@/features/worker/constants';

/** Maximum number of workers the search returns (the backend limit). */
export const SEARCH_LIMIT = 50;

// Ids are plain strings on purpose: they come from the database and are only passed back to it.
export const searchWorkerSchema = z.object({
  worker_id: z.string().min(1),
  first_name: z.string(),
  experience_months: z.number().int().nonnegative(),
  status: z.enum(statuses),
  available_from: z.string().nullable(),
  weekdays: z.array(z.number().int().min(1).max(7)),
  rate_min: z.number().nullable(),
  bio: z.string().nullable(),
  confirmed_at: z.string(),
  city: z.string(),
});
export const searchWorkersSchema = z.array(searchWorkerSchema);
export type SearchWorker = z.infer<typeof searchWorkerSchema>;

/** Accepted workers of a request with their phone numbers (only for the employer, after acceptance). */
export const requestContactSchema = z.object({
  match_id: z.string().min(1),
  worker_id: z.string().min(1),
  first_name: z.string(),
  phone: z.string(),
});
export const requestContactListSchema = z.array(requestContactSchema);
export type RequestContact = z.infer<typeof requestContactSchema>;

export const invitationStatuses = [
  'pending',
  'accepted',
  'declined',
  'withdrawn',
  'expired',
  'worker_cancelled',
  'company_cancelled',
] as const;
export type InvitationStatus = (typeof invitationStatuses)[number];

export const invitationSchema = z.object({
  match_id: z.string().min(1),
  worker_id: z.string().min(1),
  first_name: z.string(),
  initiated_by: z.enum(['company', 'worker']),
  status: z.enum(invitationStatuses),
  expires_at: z.string(),
  created_at: z.string(),
  responded_at: z.string().nullable(),
  cancel_reason: z.string().nullable(),
});
export const invitationListSchema = z.array(invitationSchema);
export type Invitation = z.infer<typeof invitationSchema>;
