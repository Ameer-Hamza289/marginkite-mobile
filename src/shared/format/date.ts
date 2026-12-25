const formatters = new Map<string, Intl.DateTimeFormat>();

// Building a formatter is costly, and a long list asks for the same few over and over.
function formatter(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify(options);
  const found = formatters.get(key) ?? new Intl.DateTimeFormat('en-US', options);
  formatters.set(key, found);
  return found;
}

/** The calendar day (YYYY-MM-DD) it is in the store's time zone. */
export function dayIn(timezone: string, instant: Date): string {
  const parts = formatter({
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const part = (type: string) => parts.find((found) => found.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** A calendar day (YYYY-MM-DD) in short words. */
export function shortDay(day: string): string {
  return formatter({ timeZone: 'UTC', month: 'short', day: 'numeric' }).format(new Date(day));
}

/** A calendar day (YYYY-MM-DD) with its year. */
export function fullDay(day: string): string {
  return formatter({ timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }).format(
    new Date(day),
  );
}

/** The calendar day (YYYY-MM-DD) that many days later, or earlier when negative. */
export function addDays(day: string, days: number): string {
  const later = new Date(`${day}T00:00:00Z`);
  later.setUTCDate(later.getUTCDate() + days);
  return later.toISOString().slice(0, 10);
}

/** A month (YYYY-MM) in words. */
export function monthName(month: string): string {
  return formatter({ timeZone: 'UTC', month: 'long', year: 'numeric' }).format(
    new Date(`${month}-01`),
  );
}

/** The day it is in the store's time zone, in full words, such as "Thursday, December 24". */
export function fullDayIn(timezone: string, instant: Date): string {
  return formatter({ timeZone: timezone, weekday: 'long', month: 'long', day: 'numeric' }).format(
    instant,
  );
}

/** The time of day in the store's time zone. */
export function timeIn(timezone: string, instant: Date): string {
  return formatter({
    timeZone: timezone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(instant);
}

/** How far into its day the store is, in minutes. */
export function minutesIntoDay(timezone: string, instant: Date): number {
  const parts = formatter({
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const part = (type: string) => Number(parts.find((found) => found.type === type)?.value);
  return part('hour') * 60 + part('minute');
}

/** The date and the time of day in the store's time zone. */
function dateTimeIn(timezone: string, instant: Date): string {
  return formatter({
    timeZone: timezone,
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(instant);
}

/** When something happened: the time alone for today, with the date for any other day. */
export function momentIn(timezone: string, instant: Date, now: Date): string {
  if (dayIn(timezone, instant) === dayIn(timezone, now)) return timeIn(timezone, instant);
  return dateTimeIn(timezone, instant);
}

/** The same zone can have an old and a new name, such as Asia/Calcutta and Asia/Kolkata. */
export function isSameTimezone(one: string, other: string): boolean {
  const nameOf = (timeZone: string) => formatter({ timeZone }).resolvedOptions().timeZone;
  return one === other || (isKnownTimezone(other) && nameOf(one) === nameOf(other));
}

/** Whether this phone can tell the time in a zone. The server may know zones an older phone does not. */
export function isKnownTimezone(timezone: string): boolean {
  try {
    formatter({ timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

/**
 * A time as a courier or the server wrote it. One with a zone is shown on the store's clock; one without
 * is already the courier's local time, and anything unreadable is shown as it came. Without `now` the date
 * is always there, for words that are read on another day.
 */
export function whenText(timezone: string, written: string, now?: Date): string {
  const zoned = /(Z|[+-]\d{2}:?\d{2})$/.test(written);
  const instant = new Date(written);
  if (!zoned || Number.isNaN(instant.getTime())) return written;
  return now ? momentIn(timezone, instant, now) : dateTimeIn(timezone, instant);
}
