import type { MyRequest } from './schemas';

const dateOptions: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' };
const timeOptions: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hour12: false };

export const formatDay = (d: Date, locale: string) => d.toLocaleDateString(locale, dateOptions);
export const formatTime = (d: Date, locale: string) => d.toLocaleTimeString(locale, timeOptions);

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/**
 * Date and time of a request: a range for single shift and casual, "from <date>" for permanent.
 * `fromWord` is the translated "from".
 */
export function formatSchedule(request: Pick<MyRequest, 'starts_at' | 'ends_at'>, locale: string, fromWord: string): string {
  const start = new Date(request.starts_at);
  if (!request.ends_at) return `${fromWord} ${formatDay(start, locale)}, ${formatTime(start, locale)}`;
  const end = new Date(request.ends_at);
  if (sameDay(start, end)) {
    return `${formatDay(start, locale)}, ${formatTime(start, locale)}–${formatTime(end, locale)}`;
  }
  return `${formatDay(start, locale)} ${formatTime(start, locale)} – ${formatDay(end, locale)} ${formatTime(end, locale)}`;
}
