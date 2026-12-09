export const cooperationTypes = ['single_shift', 'casual', 'permanent'] as const;
export type CooperationType = (typeof cooperationTypes)[number];

export const requestStatuses = ['open', 'filled', 'cancelled', 'expired'] as const;
export type RequestStatus = (typeof requestStatuses)[number];

/** Minimum experience options: the value is what is sent (months). */
export const experienceOptions = [
  { key: 'none', months: 0 },
  { key: 'm6', months: 6 },
  { key: 'y1', months: 12 },
  { key: 'y2', months: 24 },
  { key: 'y5', months: 60 },
] as const;
export type ExperienceOptionKey = (typeof experienceOptions)[number]['key'];

export const HEADCOUNT_MIN = 1;
export const HEADCOUNT_MAX = 20;
export const MAX_DAYS_AHEAD = 90;
