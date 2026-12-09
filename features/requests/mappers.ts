import { parseRate } from '@/lib/rate';

import { experienceOptions, type CooperationType } from './constants';
import type { MyRequest, RequestFormValues } from './schemas';

/** A calendar date plus a time of day, both in the device's local time zone. */
export function combineDateTime(date: Date, time: Date, extraDays = 0): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + extraDays, time.getHours(), time.getMinutes(), 0, 0);
}

type ScheduleInput = Pick<RequestFormValues, 'cooperation' | 'startDate' | 'startTime' | 'endDate' | 'endTime'>;

export type Schedule = { startsAt: Date | null; endsAt: Date | null; endsNextDay: boolean };

/**
 * Start and end for each cooperation type (spec 05, section 3.3):
 * single shift: same date; an end not later than the start is on the next day;
 * casual: both as entered; permanent: no end.
 */
export function computeSchedule(v: ScheduleInput): Schedule {
  const startsAt = v.startDate && v.startTime ? combineDateTime(v.startDate, v.startTime) : null;
  if (!startsAt || !v.cooperation || v.cooperation === 'permanent') {
    return { startsAt, endsAt: null, endsNextDay: false };
  }
  if (v.cooperation === 'single_shift') {
    if (!v.startDate || !v.endTime) return { startsAt, endsAt: null, endsNextDay: false };
    const sameDay = combineDateTime(v.startDate, v.endTime);
    if (sameDay.getTime() <= startsAt.getTime()) {
      return { startsAt, endsAt: combineDateTime(v.startDate, v.endTime, 1), endsNextDay: true };
    }
    return { startsAt, endsAt: sameDay, endsNextDay: false };
  }
  // casual
  const endsAt = v.endDate && v.endTime ? combineDateTime(v.endDate, v.endTime) : null;
  return { startsAt, endsAt, endsNextDay: false };
}

export type CreateRequestParams = {
  p_position_id: number;
  p_cooperation: CooperationType;
  p_starts_at: string;
  p_ends_at: string | null;
  p_rate: number;
  p_headcount: number;
  p_min_experience_months: number;
};

/** Form values (already validated) to the parameters of `create_request`. Timestamps are ISO strings. */
export function formToRpcParams(values: RequestFormValues): CreateRequestParams {
  const { startsAt, endsAt } = computeSchedule(values);
  const rate = parseRate(values.rate);
  if (values.positionId === null || values.cooperation === null || !startsAt || typeof rate !== 'number') {
    throw new Error('formToRpcParams called with an invalid form');
  }
  return {
    p_position_id: values.positionId,
    p_cooperation: values.cooperation,
    p_starts_at: startsAt.toISOString(),
    p_ends_at: endsAt ? endsAt.toISOString() : null,
    p_rate: rate,
    p_headcount: values.headcount,
    p_min_experience_months: values.experienceMonths,
  };
}

/** The largest option not above the given months ("Create similar" prefill). */
export function experienceMonthsToOption(months: number): number {
  let result: number = experienceOptions[0].months;
  for (const option of experienceOptions) if (option.months <= months) result = option.months;
  return result;
}

/** "Create similar": everything except dates and times. */
export function requestToPrefill(request: MyRequest): Partial<RequestFormValues> {
  return {
    positionId: request.position_id,
    cooperation: request.cooperation,
    rate: String(request.rate),
    headcount: request.headcount,
    experienceMonths: experienceMonthsToOption(request.min_experience_months),
  };
}

/** Active: open, soonest first. Archive: everything else, newest start first. */
export function groupRequests(requests: MyRequest[]): { active: MyRequest[]; archive: MyRequest[] } {
  const byStart = (r: MyRequest) => new Date(r.starts_at).getTime();
  return {
    active: requests.filter((r) => r.status === 'open').sort((a, b) => byStart(a) - byStart(b)),
    archive: requests.filter((r) => r.status !== 'open').sort((a, b) => byStart(b) - byStart(a)),
  };
}

/** The experience option (i18n key part) that matches a number of months. */
export function experienceKeyForMonths(months: number): (typeof experienceOptions)[number]['key'] {
  const months_ = experienceMonthsToOption(months);
  return (experienceOptions.find((o) => o.months === months_) ?? experienceOptions[0]).key;
}
