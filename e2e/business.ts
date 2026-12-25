import type { Answer } from './fakeServer.ts';
import { createFakeAutomation } from './automation.ts';
import { createFakeCosting } from './costing.ts';
import { createFakeExpenses } from './expenses.ts';
import { createFakeProducts } from './products.ts';
import { createFakeSettings } from './settings.ts';
import { createFakeSupplies } from './supplies.ts';

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

const ok = (body: unknown): Answer => ({ status: 200, body });

const postex = { courier: 'postex', name: 'PostEx' };

const problem = {
  ...postex,
  kind: 'late',
  tracking: 'PX-1021',
  order: '#1021',
  cod: 3200,
  paid: 0,
  missing: 3200,
  deliveredOn: daysAgo(14),
  days: 14,
};

const payout = (days: number, cod: number, parcels: number) => {
  const fees = parcels * 200;
  const tax = cod * 0.02;
  const expected = cod - fees - tax;
  return { ...postex, date: daysAgo(days), parcels, returns: 1, cod, fees, tax, expected };
};

/** The store's money, besides its daily orders. */
export function createFakeBusiness() {
  const settings = createFakeSettings();
  const automation = createFakeAutomation();
  const products = createFakeProducts();
  const costing = createFakeCosting();
  const supplies = createFakeSupplies();
  const expenses = createFakeExpenses();
  const received = new Map<string, number | null>();
  const payouts = [payout(3, 50_000, 14), payout(10, 32_000, 9)];

  const courierMoney = () => ({
    couriers: [{ id: 'postex', name: 'PostEx', owed: 41_500 }],
    problems: [problem],
    payouts: payouts.map((one) => {
      const got = received.get(one.date) ?? null;
      return { ...one, received: got, diff: got === null ? null : got - one.expected };
    }),
    lateDays: 10,
    totals: {
      owed: 41_500,
      owedCount: 12,
      net: 38_270,
      late: 1,
      lateAmt: 3200,
      short: 0,
      shortAmt: 0,
    },
    tax: { rate: 0.02, since: '2026-07-01', codPaid: 510_000, withheld: 10_200 },
    noPayoutData: ['TCS'],
  });

  /** Null when the request is about something else. */
  return function answer(method: string, path: string, body: Record<string, unknown>) {
    if (method === 'GET' && path === '/api/cod') return ok(courierMoney());
    if (method === 'PUT' && path === '/api/cod/payouts') {
      received.set(String(body.date), body.amount as number | null);
      return ok({ ok: true });
    }
    return (
      settings(method, path, body) ??
      automation(method, path, body) ??
      products(method, path, body) ??
      costing(method, path, body) ??
      supplies(method, path, body) ??
      expenses(method, path, body)
    );
  };
}
