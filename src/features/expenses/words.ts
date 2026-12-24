import { fullDay, money, monthName } from '@/shared/format';

import type { Entry, Expense, Expenses, Recurring, Repeat } from './api';

export const repeats: Record<Repeat['every'], string> = {
  week: 'Every week',
  month: 'Every month',
  year: 'Every year',
};

export const monthOf = (day: string) => day.slice(0, 7);

/** What was spent and sold in a month, and the expenses that make it up. */
export function aboutMonth({ items, categories, sales }: Expenses, month: string) {
  const entries = items.filter(({ date }) => monthOf(date) === month);
  const counted = entries.filter(({ superseded }) => !superseded);
  const totalOf = (some: Entry[]) => some.reduce((total, { amount }) => total + amount, 0);
  return {
    entries,
    spent: totalOf(counted),
    byCategory: categories
      .map((name) => ({
        name,
        spent: totalOf(counted.filter(({ category }) => category === name)),
      }))
      .filter(({ spent }) => spent > 0)
      .sort((one, other) => other.spent - one.spent),
    // A month without orders is not in the list. Without any list nobody knows.
    sales: sales ? (sales[month] ?? { amount: 0, orders: 0 }) : null,
  };
}

/** Under an expense in a list. */
export function detailsOf({ date, category, repeat, auto, superseded }: Entry): string {
  if (superseded) return `${fullDay(date)} · Not counted: Meta reports this month by itself`;
  const how = auto ? 'From Meta Ads' : repeat && repeats[repeat.every];
  return [fullDay(date), category, how].filter(Boolean).join(' · ');
}

export function whenAgain({ repeat, next, ended }: Recurring): string {
  const every = repeats[repeat.every];
  if (ended) return `${every} · Stopped`;
  return next ? `${every} · Next on ${fullDay(next)}` : `${every} · No more dates`;
}

/** The one-time or repeating expense behind an id. */
export const findExpense = ({ items, recurring }: Expenses, id: string): Expense | undefined =>
  recurring.find((one) => one.id === id) ??
  items.find((one) => one.id === id && !one.seriesId && !one.auto);

/** What to open for an expense in a list. What Meta reports cannot be opened. */
export const idToOpen = ({ id, seriesId, auto }: Entry) => (auto ? undefined : (seriesId ?? id));

/** Whether a change can leave the earlier months as they were. */
export const canSplit = ({ date, repeat }: Expense, today: string) =>
  Boolean(repeat) && !isStopped(repeat, today) && monthOf(date) < monthOf(today);

export const isStopped = (repeat: Expense['repeat'], today: string) =>
  Boolean(repeat?.until && repeat.until < today);

export function questionBeforeDeleting({ item, amount, date, repeat }: Expense, currency: string) {
  const what = `${item}, ${money(amount, currency)}`;
  return {
    title: 'Delete this expense?',
    text: repeat
      ? `${what} ${repeats[repeat.every].toLowerCase()}. It is taken out of every month, also the past ones. To keep those, stop it instead.`
      : `${what} on ${fullDay(date)}.`,
    yes: 'Delete',
    destructive: true,
  };
}

export const questionBeforeStopping = ({ item }: Expense) => ({
  title: `Stop ${item}?`,
  text: 'What it cost up to today still counts. After today it no longer does.',
  yes: 'Stop repeating',
});

/** The two answers to which days a change is for. */
export const scopes = (today: string) =>
  [
    { id: 'future', name: `From ${monthName(monthOf(today))} on` },
    { id: 'all', name: 'Every date, also earlier months' },
  ] as const;
