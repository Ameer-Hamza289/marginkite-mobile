import type { Glance } from '@/features/business';
import { dayIn, fullDay, money } from '@/shared/format';

import {
  type Entry,
  type Expense,
  type Expenses,
  readExpenses,
  type Recurring,
  type Repeat,
} from './api';

export const repeats: Record<Repeat['every'], string> = {
  week: 'Every week',
  month: 'Every month',
  year: 'Every year',
};

export const monthOf = (day: string) => day.slice(0, 7);

const totalOf = (some: Entry[]) => some.reduce((total, { amount }) => total + amount, 0);

/**
 * What each category took, most first. It goes by the entries' own categories, so that one the server no
 * longer lists still counts; the list only decides between equal amounts.
 */
function spentByCategory(counted: Entry[], categories: string[]) {
  const named = [...new Set([...categories, ...counted.map(({ category }) => category)])];
  return named
    .map((name) => ({ name, spent: totalOf(counted.filter(({ category }) => category === name)) }))
    .filter(({ spent }) => spent > 0)
    .sort((one, other) => other.spent - one.spent);
}

/** What was spent and sold in a month, and the expenses that make it up. */
export function aboutMonth({ items, categories, sales }: Expenses, month: string) {
  const entries = items.filter(({ date }) => monthOf(date) === month);
  const counted = entries.filter(({ superseded }) => !superseded);
  return {
    entries,
    spent: totalOf(counted),
    byCategory: spentByCategory(counted, categories),
    // A month without orders is not in the list. Without any list nobody knows.
    sales: sales ? (sales[month] ?? { amount: 0, orders: 0 }) : null,
  };
}

/** On the way to the page: what was spent this month in the store's own calendar. */
export const expensesGlance: Glance<Expenses> = {
  read: readExpenses,
  status: (expenses, { currency, timezone }) => {
    const { spent } = aboutMonth(expenses, monthOf(dayIn(timezone, new Date())));
    return spent > 0 ? `${money(spent, currency)} spent this month` : undefined;
  },
};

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

/**
 * The first day that a change "from this month on" is for, or undefined when a change can only be for every
 * day: the expense happens once, started this month, or has no days left.
 */
export function firstDayToChange({ items, recurring }: Expenses, expense: Expense, today: string) {
  if (!expense.repeat || monthOf(expense.date) >= monthOf(today)) return undefined;
  const thisMonth = items
    .filter(({ seriesId, date }) => seriesId === expense.id && monthOf(date) === monthOf(today))
    .map(({ date }) => date)
    .sort();
  return thisMonth[0] ?? recurring.find(({ id }) => id === expense.id)?.next ?? undefined;
}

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

export function questionBeforeStopping({ item, date }: Expense, today: string, isChanged: boolean) {
  const text =
    date > today
      ? 'It has not started yet, so it is deleted.'
      : 'What it cost up to today still counts. After today it no longer does.';
  return {
    title: `Stop ${item}?`,
    text: isChanged ? `${text} What you changed here is not saved.` : text,
    yes: 'Stop repeating',
  };
}

/** The two answers to which days a change is for. */
export const scopes = (firstDay: string) =>
  [
    { id: 'future', name: `From ${fullDay(firstDay)} on` },
    { id: 'all', name: 'Every date, also earlier months' },
  ] as const;
