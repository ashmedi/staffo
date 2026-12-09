import { fromDateString } from '@/features/worker/mappers';

import { availabilityInfo } from './mappers';
import type { SearchWorker } from './schemas';

/** Minimal translate function (so the formatters can be tested with a stub). */
export type Translate = (key: string, options?: Record<string, unknown>) => string;

export const formatShortDate = (iso: string, locale: string) =>
  fromDateString(iso.slice(0, 10)).toLocaleDateString(locale, { day: 'numeric', month: 'short' });

export const formatDateTime = (iso: string, locale: string) =>
  new Date(iso).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });

/** "Available now", "From 12 Dec" or "Fri, Sat". */
export function availabilityText(worker: SearchWorker, t: Translate, locale: string): string {
  const info = availabilityInfo(worker);
  switch (info.kind) {
    case 'now':
      return t('matching.card.availableNow');
    case 'from':
      return t('matching.card.availableFrom', { date: formatShortDate(info.date, locale) });
    case 'days':
      return t('matching.card.onDays', { days: info.days.map((d) => t(`worker.weekdays.short.${d}`)).join(', ') });
    default:
      return t('worker.status.unavailable');
  }
}

/** A timestamp as a short local date ("8 Dec 2026"). */
export const formatTimestampDate = (iso: string, locale: string) =>
  new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
