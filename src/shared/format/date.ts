/** The calendar day (YYYY-MM-DD) it is in the store's time zone. */
export function dayIn(timezone: string, instant: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const part = (type: string) => parts.find((found) => found.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** The time of day in the store's time zone. */
export function timeIn(timezone: string, instant: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(instant);
}

/** When something happened: the time alone for today, with the date for any other day. */
export function momentIn(timezone: string, instant: Date, now: Date): string {
  if (dayIn(timezone, instant) === dayIn(timezone, now)) return timeIn(timezone, instant);
  return new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(instant);
}

/** Whether this phone can tell the time in a zone. The server may know zones an older phone does not. */
export function isKnownTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}
