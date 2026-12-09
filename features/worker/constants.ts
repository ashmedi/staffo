export const experienceRanges = [
  { key: 'lt6m', months: 0 },
  { key: '6to12m', months: 6 },
  { key: '1to2y', months: 12 },
  { key: '2to5y', months: 24 },
  { key: '5yplus', months: 60 },
] as const;
export type ExperienceKey = (typeof experienceRanges)[number]['key'];
export const experienceKeys = experienceRanges.map((r) => r.key) as [ExperienceKey, ...ExperienceKey[]];

export const distanceOptions = [5, 10, 15, 25, 50] as const;
export const DEFAULT_DISTANCE_KM = 15;

export const statuses = ['now', 'from_date', 'side_jobs', 'unavailable'] as const;
export type AvailabilityStatus = (typeof statuses)[number];

/** 1 = Monday ... 7 = Sunday. */
export const weekdays = [1, 2, 3, 4, 5, 6, 7] as const;

export const BIO_MAX_LENGTH = 500;
export const PHONE_PREFIX = '+48';
