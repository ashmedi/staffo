import { z } from 'zod';

import { legalDocs } from '@/lib/legal';

export const roleSchema = z.enum(['worker', 'employer']);
export type Role = z.infer<typeof roleSchema>;

/** Route params of the consents screen. */
export const consentsParamsSchema = z.object({ role: roleSchema });

/** Route params of the legal screen. */
export const legalParamsSchema = z.object({ doc: z.enum(legalDocs) });
