const DEFAULT_LENGTH_MS = 8 * 60 * 60 * 1000;

export type CalendarEventInput = {
  title: string;
  startsAt: string;
  endsAt: string | null;
  location: string;
  notes: string;
};

/** The prefilled event. A shift without an end lasts 8 hours in the calendar. */
export function buildCalendarEvent({ title, startsAt, endsAt, location, notes }: CalendarEventInput) {
  const startDate = new Date(startsAt);
  return {
    title,
    startDate,
    endDate: endsAt ? new Date(endsAt) : new Date(startDate.getTime() + DEFAULT_LENGTH_MS),
    location,
    notes,
  };
}

/**
 * Opens the system "add event" dialog: the user saves (or not) in their own calendar app, so no
 * calendar permission is asked for. The module is loaded on demand: a build without it must not crash.
 */
export async function addToCalendar(input: CalendarEventInput): Promise<void> {
  const { createEventInCalendarAsync } = await import('expo-calendar/legacy');
  await createEventInCalendarAsync(buildCalendarEvent(input));
}
