import { fullDay, monthName, shortDay } from '@/shared/format';

import type { Period } from './api';

type Named = Period & { name: string };
/** Two periods next to each other. */
export type Comparison = {
  title: string;
  now: Named;
  before: Named;
  /** Today is not over: it is compared with yesterday up to the same time. */
  isToday?: boolean;
  /** What to compare a month with, when there is a choice. */
  against?: 'month' | 'year';
};

const DAY_MS = 86_400_000;
const atMidnight = (day: string) => Date.parse(`${day}T00:00:00Z`);
const toDay = (time: number) => new Date(time).toISOString().slice(0, 10);

export const addDays = (day: string, days: number) => toDay(atMidnight(day) + days * DAY_MS);
/** How many days a period has, counting both ends. */
const lengthOf = ({ from, to }: Period) => (atMidnight(to) - atMidnight(from)) / DAY_MS + 1;

const monthOf = (day: string) => day.slice(0, 7);
function addMonths(month: string, months: number) {
  const [year = 0, number = 1] = month.split('-').map(Number);
  return monthOf(toDay(Date.UTC(year, number - 1 + months, 1)));
}
const lastDayOf = (month: string) => addDays(`${addMonths(month, 1)}-01`, -1);
/** The same day of another month, or its last one when it is shorter. */
function sameDayIn(month: string, day: string) {
  const last = lastDayOf(month);
  const same = `${month}-${day.slice(8)}`;
  return same < last ? same : last;
}

function today(day: string): Comparison {
  const yesterday = addDays(day, -1);
  return {
    title: 'Today',
    now: { name: 'Today', from: day, to: day },
    before: { name: 'Yesterday', from: yesterday, to: yesterday },
    isToday: true,
  };
}

/** From Monday on, with the same days of last week. */
function week(day: string): Comparison {
  const sinceMonday = (new Date(atMidnight(day)).getUTCDay() + 6) % 7;
  const monday = addDays(day, -sinceMonday);
  return {
    title: 'This week',
    now: { name: 'This week', from: monday, to: day },
    before: { name: 'Last week', from: addDays(monday, -7), to: addDays(day, -7) },
  };
}

function year(day: string): Comparison {
  const [thisYear, lastYear] = [day.slice(0, 4), String(Number(day.slice(0, 4)) - 1)];
  const to = sameDayIn(`${lastYear}${day.slice(4, 7)}`, day);
  return {
    title: 'This year',
    now: { name: thisYear, from: `${thisYear}-01-01`, to: day },
    before: { name: lastYear, from: `${lastYear}-01-01`, to },
  };
}

/** A month that is still going on is compared with the same days of the other. */
function month(of: string, day: string, against: 'month' | 'year'): Comparison {
  const isOver = of < monthOf(day);
  const other = addMonths(of, against === 'year' ? -12 : -1);
  return {
    title: monthName(of),
    now: { name: monthName(of), from: `${of}-01`, to: isOver ? lastDayOf(of) : day },
    before: {
      name: monthName(other),
      from: `${other}-01`,
      to: isOver ? lastDayOf(other) : sameDayIn(other, day),
    },
    against,
  };
}

/** Longer ones are refused by the server. */
const LONGEST = 400;
/** The 31st of February has the right digits, but is no day. */
const isDay = (text: string) =>
  Number.isFinite(atMidnight(text)) && toDay(atMidnight(text)) === text;

/** What is wrong with a period someone picked. */
export function problemWith(period: Period, day: string): string | undefined {
  if (!period.from || !period.to) return 'Pick the first and the last day';
  if (period.from > period.to) return 'The last day is before the first one';
  if (period.to > day) return 'Pick days up to today';
  return lengthOf(period) > LONGEST ? `Pick at most ${LONGEST} days` : undefined;
}

/** Two picked periods as one part of a route. */
export const pathOfPicked = (now: Period, before: Period) =>
  [now.from, now.to, before.from, before.to].join('_');

function picked(path: string, day: string): Comparison | undefined {
  const [from = '', to = '', otherFrom = '', otherTo = ''] = path.split('_');
  const now = { from, to };
  const before = { from: otherFrom, to: otherTo };
  if (![from, to, otherFrom, otherTo].every(isDay)) return undefined;
  if (problemWith(now, day) || problemWith(before, day)) return undefined;
  return {
    title: 'Two periods',
    now: { name: daysOf(now), ...now },
    before: { name: daysOf(before), ...before },
  };
}

const named: Record<string, (day: string) => Comparison> = { today, week, year };

/** The periods behind a route: today, week, year, a month, or two that were picked. */
export function comparisonFor(path: string, day: string, against?: string): Comparison | undefined {
  if (Object.hasOwn(named, path)) return named[path]?.(day);
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(path)) {
    return path > monthOf(day)
      ? undefined
      : month(path, day, against === 'year' ? 'year' : 'month');
  }
  return /^(\d{4}-\d{2}-\d{2}(_|$)){4}$/.test(path) ? picked(path, day) : undefined;
}

/** A period in words. The year is left out where both ends are in the same one. */
export function daysOf({ from, to }: Period): string {
  if (from === to) return fullDay(from);
  const start = from.slice(0, 4) === to.slice(0, 4) ? shortDay(from) : fullDay(from);
  return `${start} – ${fullDay(to)}`;
}
