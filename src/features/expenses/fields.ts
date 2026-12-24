import { amountIn, fullDay } from '@/shared/format';

import type { Expense, ExpenseBody, Repeat } from './api';

/** Everything that is typed or chosen about an expense. */
export type Fields = {
  item: string;
  amount: string;
  category: string;
  date: string;
  repeat: 'once' | Repeat['every'];
  until: string;
  note: string;
};
export type Problems = Partial<Record<keyof Fields, string>>;

export const emptyFields = (today: string, category: string): Fields => ({
  item: '',
  amount: '',
  category,
  date: today,
  repeat: 'once',
  until: '',
  note: '',
});

export const fieldsOf = (expense: Expense): Fields => ({
  item: expense.item,
  amount: String(expense.amount),
  category: expense.category,
  date: expense.date,
  repeat: expense.repeat?.every ?? 'once',
  until: expense.repeat?.until ?? '',
  note: expense.note ?? '',
});

/** What is sent for these fields, once nothing is wrong with them. */
export const bodyOf = (fields: Fields): ExpenseBody => ({
  date: fields.date,
  item: fields.item.trim(),
  category: fields.category,
  amount: amountIn(fields.amount) ?? 0,
  note: fields.note.trim(),
  repeat: fields.repeat === 'once' ? null : { every: fields.repeat, until: fields.until || null },
});

export const isSame = (one: Fields, other: Fields) =>
  JSON.stringify(bodyOf(one)) === JSON.stringify(bodyOf(other));

/** `firstDay` is when the change starts, for one that leaves the earlier days as they were. */
export function problemsOf(fields: Fields, today: string, firstDay = fields.date): Problems {
  const { item, amount, repeat, until } = fields;
  const isOnce = repeat === 'once';
  const checks: [keyof Fields, boolean, string][] = [
    ['item', Boolean(item.trim()), 'Enter what it was for, such as Shop rent'],
    ['amount', Boolean(amountIn(amount)), 'Enter an amount, such as 2500'],
    // One that repeats may start later, but what is not spent yet is no expense.
    ['date', !isOnce || firstDay <= today, 'Pick today or an earlier day'],
    ['until', isOnce || !until || until >= firstDay, `Pick ${fullDay(firstDay)} or later`],
  ];
  return Object.fromEntries(
    checks.filter(([, isRight]) => !isRight).map(([field, , problem]) => [field, problem]),
  );
}
