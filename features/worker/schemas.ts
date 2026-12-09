import { z } from 'zod';

import {
  BIO_MAX_LENGTH,
  DEFAULT_DISTANCE_KM,
  experienceKeys,
  statuses,
  type ExperienceKey,
} from './constants';
import { PHONE_PREFIX, normalizePhone } from '@/lib/phone';
import { parseRate } from '@/lib/rate';

const msg = (key: string) => ({ message: key });

/** Today at 00:00 and the same day one year ahead (inclusive). */
export function dateRange(now = new Date()) {
  const min = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const max = new Date(min.getFullYear() + 1, min.getMonth(), min.getDate());
  return { min, max };
}

/** Whole wizard / edit form. Error messages are i18n keys. */
export const workerFormSchema = z
  .object({
    positions: z
      .array(
        z.object({
          positionId: z.number().int(),
          experience: z.enum(experienceKeys).nullable(),
        }),
      )
      .min(1, msg('worker.validation.positionsRequired'))
      .refine((list) => list.every((p) => p.experience !== null), msg('worker.validation.experienceRequired')),
    cityId: z.number().int().nullable(),
    maxDistanceKm: z.number().int().min(1).max(200),
    rateMin: z.string().refine((v) => parseRate(v) !== undefined, msg('worker.validation.rateInvalid')),
    status: z.enum(statuses).nullable(),
    availableFrom: z.date().nullable(),
    weekdays: z.array(z.number().int().min(1).max(7)),
    phone: z.string().refine((v) => normalizePhone(v) !== null, msg('worker.validation.phoneInvalid')),
    bio: z.string().max(BIO_MAX_LENGTH, msg('worker.validation.bioTooLong')),
  })
  .superRefine((v, ctx) => {
    if (v.cityId === null) {
      ctx.addIssue({ code: 'custom', path: ['cityId'], ...msg('worker.validation.cityRequired') });
    }
    if (v.status === null) {
      ctx.addIssue({ code: 'custom', path: ['status'], ...msg('worker.validation.statusRequired') });
    }
    if (v.status === 'from_date') {
      const { min, max } = dateRange();
      if (!v.availableFrom) {
        ctx.addIssue({ code: 'custom', path: ['availableFrom'], ...msg('worker.validation.dateRequired') });
      } else if (v.availableFrom < min || v.availableFrom > max) {
        ctx.addIssue({ code: 'custom', path: ['availableFrom'], ...msg('worker.validation.dateOutOfRange') });
      }
    }
    if (v.status === 'side_jobs' && v.weekdays.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['weekdays'], ...msg('worker.validation.weekdaysRequired') });
    }
  });

export type WorkerFormValues = z.infer<typeof workerFormSchema>;
export type PositionSelection = WorkerFormValues['positions'][number];

export const defaultWorkerFormValues: WorkerFormValues = {
  positions: [],
  cityId: null,
  maxDistanceKm: DEFAULT_DISTANCE_KM,
  rateMin: '',
  status: null,
  availableFrom: null,
  weekdays: [],
  phone: PHONE_PREFIX,
  bio: '',
};

/** Which form fields belong to which wizard step. */
export const stepFields = {
  1: ['positions'],
  2: ['cityId', 'maxDistanceKm', 'rateMin'],
  3: ['status', 'availableFrom', 'weekdays'],
  4: ['phone', 'bio'],
} as const satisfies Record<number, readonly (keyof WorkerFormValues)[]>;
export type WizardStep = keyof typeof stepFields;

/** Messages (i18n keys) of the problems that block a step. Pure; also drives "Next". */
export function stepIssues(step: WizardStep, values: WorkerFormValues): string[] {
  const result = workerFormSchema.safeParse(values);
  if (result.success) return [];
  const fields: readonly string[] = stepFields[step];
  return [
    ...new Set(
      result.error.issues.filter((issue) => fields.includes(String(issue.path[0]))).map((issue) => issue.message),
    ),
  ];
}

export function isStepValid(step: WizardStep, values: WorkerFormValues): boolean {
  return stepIssues(step, values).length === 0;
}

/** Response of `get_my_worker_profile`, validated at runtime. */
export const workerProfileResponseSchema = z.object({
  city_id: z.number().int(),
  city: z.string(),
  max_distance_km: z.number().int(),
  rate_min: z.number().nullable(),
  status: z.enum(statuses),
  available_from: z.string().nullable(),
  is_visible: z.boolean(),
  bio: z.string().nullable(),
  availability_confirmed_at: z.string(),
  phone: z.string().nullable(),
  positions: z.array(z.object({ position_id: z.number().int(), experience_months: z.number().int() })),
  weekdays: z.array(z.number().int()),
});
export type WorkerProfileResponse = z.infer<typeof workerProfileResponseSchema>;

export type { ExperienceKey };
