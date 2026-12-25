import type { Answer } from './fakeServer.ts';

const ok = (body: unknown): Answer => ({ status: 200, body });
type Body = Record<string, unknown>;
type Expense = Body & {
  id: string;
  date: string;
  amount: number;
  repeat: { every: string; until: string | null } | null;
};

/** In the store's time zone, as the app counts its days. */
const today = () => new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
/** The first day of the month this many months ago. */
function firstOf(monthsAgo: number) {
  const now = new Date(today());
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, 1))
    .toISOString()
    .slice(0, 10);
}

const rent = (): Expense => ({
  id: 'expense-rent',
  date: firstOf(2),
  item: 'Shop rent',
  category: 'Other',
  amount: 25_000,
  note: '',
  repeat: { every: 'month', until: null },
});
const stock = (): Expense => ({
  id: 'expense-stock',
  date: firstOf(1),
  item: 'Watch restock (40 pieces)',
  category: 'Stock purchase',
  amount: 118_000,
  note: '',
  repeat: null,
});

/** Each day an expense fell on. All that repeat here do so on the first of the month. */
const daysOf = (expense: Expense, months: string[]) =>
  expense.repeat
    ? months.map((month) => ({
        ...expense,
        id: `${expense.id}@${month}-01`,
        seriesId: expense.id,
        date: `${month}-01`,
      }))
    : [expense];

/** What the store spends. Null when the request is about something else. */
export function createFakeExpenses() {
  let expenses = [rent(), stock()];

  function all() {
    const months = [0, 1, 2].map((ago) => firstOf(ago).slice(0, 7));
    return {
      items: expenses
        .flatMap((expense) => daysOf(expense, months))
        .sort((one, other) => other.date.localeCompare(one.date)),
      sample: false,
      recurring: expenses
        .filter(({ repeat }) => repeat)
        .map((expense) => ({ ...expense, next: firstOf(-1), ended: false })),
      categories: ['Stock purchase', 'Packaging', 'Marketing', 'Meta Ads', 'Shipping', 'Other'],
      months,
      sales: Object.fromEntries(
        months.map((month, index) => [month, { amount: 310_000 + index * 20_000, orders: 92 }]),
      ),
      salesError: null,
      metaConnected: true,
      metaError: null,
    };
  }

  return function answer(method: string, path: string, body: Body): Answer | null {
    const [matched, id] = /^\/api\/expenses(?:\/([\w-]+))?$/.exec(path) ?? [];
    if (!matched) return null;
    if (method === 'GET') return ok(all());
    if (method === 'DELETE') {
      expenses = expenses.filter((one) => one.id !== id);
      return ok({ ok: true });
    }
    const saved = { date: today(), ...body, id: id ?? `expense-${expenses.length + 1}` } as Expense;
    expenses = [...expenses.filter((one) => one.id !== id), saved];
    return ok(saved);
  };
}
