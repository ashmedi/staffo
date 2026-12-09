import { parsePhoneNumberFromString } from 'libphonenumber-js';

import { experienceRanges, type ExperienceKey } from './constants';
import type { WorkerFormValues, WorkerProfileResponse } from './schemas';

/** Months saved in the database for a range (its lower bound). */
export function experienceKeyToMonths(key: ExperienceKey): number {
  return (experienceRanges.find((r) => r.key === key) ?? experienceRanges[0]).months;
}

/** The range with that exact lower bound, or the largest bound not above the value. */
export function experienceMonthsToKey(months: number): ExperienceKey {
  let result: ExperienceKey = experienceRanges[0].key;
  for (const range of experienceRanges) {
    if (range.months <= months) result = range.key;
  }
  return result;
}

/** E.164 number, or null when the input is not a valid international number. */
export function normalizePhone(input: string): string | null {
  const parsed = parsePhoneNumberFromString(input.trim());
  return parsed?.isValid() ? parsed.number : null;
}

/**
 * Minimum rate per hour. '' means "not specified" (null). Comma or dot, 0-9999,
 * at most two decimals. Returns undefined when the text is not a valid rate.
 */
export function parseRate(input: string): number | null | undefined {
  const text = input.trim().replace(',', '.');
  if (text === '') return null;
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(text)) return undefined;
  const value = Number(text);
  return value >= 0 && value <= 9999 ? value : undefined;
}

export function toDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 'YYYY-MM-DD' to a local Date (midnight). */
export function fromDateString(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export type SaveWorkerProfileParams = {
  p_city_id: number;
  p_max_distance_km: number;
  p_rate_min: number | null;
  p_status: 'now' | 'from_date' | 'side_jobs' | 'unavailable';
  p_available_from: string | null;
  p_positions: { position_id: number; experience_months: number }[];
  p_weekdays: number[];
  p_bio: string | null;
  p_phone: string;
};

/** Form values (already validated) to the parameters of `save_worker_profile`. */
export function formToRpcParams(values: WorkerFormValues): SaveWorkerProfileParams {
  const phone = normalizePhone(values.phone);
  if (values.cityId === null || values.status === null || phone === null) {
    throw new Error('formToRpcParams called with an invalid form');
  }
  const rate = parseRate(values.rateMin);
  const bio = values.bio.trim();
  return {
    p_city_id: values.cityId,
    p_max_distance_km: values.maxDistanceKm,
    p_rate_min: rate ?? null,
    p_status: values.status,
    p_available_from:
      values.status === 'from_date' && values.availableFrom ? toDateString(values.availableFrom) : null,
    p_positions: values.positions.map((p) => ({
      position_id: p.positionId,
      experience_months: experienceKeyToMonths(p.experience ?? 'lt6m'),
    })),
    p_weekdays: [...values.weekdays].sort((a, b) => a - b),
    p_bio: bio === '' ? null : bio,
    p_phone: phone,
  };
}

/** Server profile to form values (edit screen). */
export function profileToForm(profile: WorkerProfileResponse): WorkerFormValues {
  return {
    positions: profile.positions.map((p) => ({
      positionId: p.position_id,
      experience: experienceMonthsToKey(p.experience_months),
    })),
    cityId: profile.city_id,
    maxDistanceKm: profile.max_distance_km,
    rateMin: profile.rate_min === null ? '' : String(profile.rate_min),
    status: profile.status,
    availableFrom: profile.available_from ? fromDateString(profile.available_from) : null,
    weekdays: profile.weekdays,
    phone: profile.phone ?? '',
    bio: profile.bio ?? '',
  };
}
