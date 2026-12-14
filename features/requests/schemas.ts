import { z } from 'zod';

import { parseRate } from '@/lib/rate';

import {
  HEADCOUNT_MAX,
  HEADCOUNT_MIN,
  MAX_DAYS_AHEAD,
  cooperationTypes,
  experienceOptions,
  requestStatuses,
} from './constants';
import { computeSchedule } from './mappers';

const msg = (key: string) => ({ message: key });

/** New request form. Error messages are i18n keys. Dates and times are separate values (local time). */
export const requestFormSchema = z
  .object({
    positionId: z.number().int().nullable(),
    cooperation: z.enum(cooperationTypes).nullable(),
    startDate: z.date().nullable(),
    startTime: z.date().nullable(),
    endDate: z.date().nullable(),
    endTime: z.date().nullable(),
    rate: z.string(),
    headcount: z
      .number()
      .int()
      .min(HEADCOUNT_MIN, msg('requests.validation.headcountInvalid'))
      .max(HEADCOUNT_MAX, msg('requests.validation.headcountInvalid')),
    experienceMonths: z.number().refine((m) => experienceOptions.some((o) => o.months === m)),
  })
  .superRefine((v, ctx) => {
    const issue = (path: string, key: string) => ctx.addIssue({ code: 'custom', path: [path], ...msg(key) });

    if (v.positionId === null) issue('positionId', 'requests.validation.positionRequired');
    if (v.cooperation === null) issue('cooperation', 'requests.validation.cooperationRequired');

    const rate = parseRate(v.rate);
    if (rate === null) issue('rate', 'requests.validation.rateRequired');
    else if (rate === undefined || rate <= 0) issue('rate', 'requests.validation.rateInvalid');

    if (v.startDate === null) issue('startDate', 'requests.validation.dateRequired');
    if (v.startTime === null) issue('startTime', 'requests.validation.timeRequired');

    const { startsAt, endsAt } = computeSchedule(v);
    if (startsAt) {
      const now = Date.now();
      if (startsAt.getTime() <= now) issue('startDate', 'requests.validation.startInPast');
      else if (startsAt.getTime() > now + MAX_DAYS_AHEAD * 24 * 60 * 60 * 1000) {
        issue('startDate', 'requests.validation.startTooFar');
      }
    }

    if (v.cooperation === 'single_shift' && v.endTime === null) {
      issue('endTime', 'requests.validation.endRequired');
    }
    if (v.cooperation === 'casual') {
      if (v.endDate === null) issue('endDate', 'requests.validation.endDateRequired');
      if (v.endTime === null) issue('endTime', 'requests.validation.endRequired');
      if (startsAt && endsAt && endsAt <= startsAt) issue('endTime', 'requests.validation.endBeforeStart');
    }
  });

export type RequestFormValues = z.infer<typeof requestFormSchema>;

export const defaultRequestFormValues: RequestFormValues = {
  positionId: null,
  cooperation: null,
  startDate: null,
  startTime: null,
  endDate: null,
  endTime: null,
  rate: '',
  headcount: 1,
  experienceMonths: 0,
};

/** Request as returned by `list_my_requests` / `get_my_request`, validated at runtime. */
export const requestSchema = z.object({
  id: z.string(),
  position_id: z.number().int(),
  cooperation: z.enum(cooperationTypes),
  starts_at: z.string(),
  ends_at: z.string().nullable(),
  rate: z.number(),
  headcount: z.number().int(),
  accepted_count: z.number().int().nonnegative(),
  min_experience_months: z.number().int(),
  status: z.enum(requestStatuses),
  created_at: z.string(),
  location: z.object({ id: z.string(), name: z.string(), address: z.string(), city: z.string() }),
});
export type MyRequest = z.infer<typeof requestSchema>;

export const requestListSchema = z.array(requestSchema);

/** Route param of the details screen. */
export const requestIdSchema = z.string().uuid();
