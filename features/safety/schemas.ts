import { z } from 'zod';

export const reportReasons = ['spam', 'fake_profile', 'inappropriate_photo', 'harassment', 'scam', 'other'] as const;
export type ReportReason = (typeof reportReasons)[number];

export const DETAILS_MAX_LENGTH = 1000;

export const reportSchema = z.object({
  reason: z.enum(reportReasons),
  details: z.string().trim().max(DETAILS_MAX_LENGTH),
});

/** A worker gets blocked companies, an employer gets blocked workers. */
const blockSchema = z.union([
  z
    .object({ company_id: z.string(), name: z.string(), created_at: z.string() })
    .transform((b) => ({ kind: 'company' as const, id: b.company_id, name: b.name })),
  z
    .object({ worker_id: z.string(), first_name: z.string(), created_at: z.string() })
    .transform((b) => ({ kind: 'worker' as const, id: b.worker_id, name: b.first_name })),
]);
export const blocksSchema = z.array(blockSchema);
export type Block = z.output<typeof blockSchema>;

/** Who the menu acts on. A company is addressed through the invitation it sent. */
export type SafetyTarget =
  | { type: 'worker'; id: string; name: string }
  | { type: 'company'; matchId: string; name: string };
