import { focusManager } from '@tanstack/react-query';
import { delay, HttpResponse } from 'msw';

import { act, fireEvent, openApp, screen, waitFor } from './support/app';
import { press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { get, meAs, meWithoutShopify, reply, server } from './support/server';

const totals = { owedCount: 12, net: 38_270, late: 0, lateAmt: 0, short: 0, shortAmt: 0 };
const money = (owed: number) => ({
  couriers: [{ id: 'postex', name: 'PostEx', owed }],
  problems: [],
  payouts: [],
  lateDays: 10,
  totals: { ...totals, owed },
  tax: { rate: 0, since: '2025-07-01', codPaid: 0, withheld: 0 },
  noPayoutData: [],
});
const supply = (name: string, low: boolean) => ({
  id: name,
  name,
  onHand: 40,
  unitCost: 3.5,
  lowAt: 50,
  usePer: 'parcel',
  qtyPer: 1,
  matchSkus: '',
  backOnReturn: false,
  used30: 0,
  daysLeft: null,
  low,
  value: 140,
});
const product = (numericId: string, totalInventory: number) => ({
  numericId,
  title: `Product ${numericId}`,
  status: 'ACTIVE',
  totalInventory,
  tracksInventory: true,
  image: null,
  variants: [{ price: 2500, sku: null }],
});
const expense = (id: string, date: string, amount: number) => ({
  id,
  date,
  item: 'Tape',
  category: 'Packaging',
  amount,
  note: '',
  repeat: null,
});
const expenses = (items: object[]) => ({
  items,
  recurring: [],
  categories: ['Packaging'],
  months: ['2026-01'],
  sales: null,
  metaConnected: false,
  metaError: null,
});

type Replies = { cod: object; supplies: object; products: object; expenses: object };
const filled: Replies = {
  cod: money(41_500),
  supplies: { supplies: [supply('Mailer bag', true), supply('Gift box', false)] },
  products: [product('1', 2), product('2', 0), product('3', 40)],
  expenses: expenses([
    expense('e1', '2026-01-12', 1500),
    expense('e2', '2026-01-03', 700),
    expense('e3', '2025-12-20', 9000),
  ]),
};
const quiet: Replies = {
  cod: money(0),
  supplies: { supplies: [supply('Gift box', false)] },
  products: [product('3', 40)],
  expenses: expenses([expense('e3', '2025-12-20', 9000)]),
};

/** The four reads the Business tab shares with its pages, each answered by `answer`. */
function serve(answer: (path: keyof Replies, body: object) => Response | Promise<Response>) {
  const reads = { cod: 0, supplies: 0, products: 0, expenses: 0 };
  const read = (path: keyof Replies, body: object) =>
    get(`/api/${path}`, () => {
      reads[path] += 1;
      return answer(path, body);
    });
  server.use(
    read('cod', filled.cod),
    read('supplies', filled.supplies),
    read('products', filled.products),
    read('expenses', filled.expenses),
  );
  return reads;
}
const replying = (replies: Replies) => (path: keyof Replies) => HttpResponse.json(replies[path]);

async function openBusiness(me: object = meAs('owner')) {
  savedItems.set('marginkite.session', 'tok-1');
  server.use(get('/api/me', reply(me)));
  await openApp('/business');
}
const row = (name: string | RegExp) => screen.findByRole('button', { name });
const plainRows = ['Courier money', 'Packing supplies', 'Products', 'Expenses'];

beforeEach(() => jest.useFakeTimers({ now: new Date('2026-01-15T09:00:00Z') }));
afterEach(() => jest.useRealTimers());

describe('the Business tab', () => {
  it('says on each way in what needs a look there', async () => {
    serve(replying(filled));
    await openBusiness();

    expect(await row('Courier money, Rs 41,500 still with couriers')).toBeOnTheScreen();
    expect(await row('Packing supplies, 1 running low')).toBeOnTheScreen();
    expect(await row('Products, 2 low on stock')).toBeOnTheScreen();
    expect(await row('Expenses, Rs 2,200 spent this month')).toBeOnTheScreen();
    expect(screen.getByText('Rs 41,500 still with couriers')).toBeOnTheScreen();
    for (const name of ['Shipping', 'Costing', 'Stats', 'Strategy', 'Marketing']) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
    for (const name of ['Automation', 'Settings']) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
  });

  it('puts shipping next to courier money', async () => {
    serve(replying(filled));
    await openBusiness();

    await row(/still with couriers/);
    const names = screen
      .getAllByRole('button')
      .map(({ props }) => String(props.accessibilityLabel).split(',')[0]);
    expect(names.indexOf('Shipping')).toBe(names.indexOf('Courier money') + 1);
    expect(screen.getByText('Couriers')).toBeOnTheScreen();
  });

  it('says nothing more where nothing needs a look', async () => {
    const reads = serve(replying(quiet));
    await openBusiness();

    await waitFor(() => expect(reads).toEqual({ cod: 1, supplies: 1, products: 1, expenses: 1 }));
    await act(() => jest.advanceTimersByTimeAsync(100));
    for (const name of plainRows) expect(await row(name)).toBeOnTheScreen();
  });

  it('shows the ways in without a figure, and without waiting, while they are read', async () => {
    const reads = serve(async () => {
      await delay('infinite');
      return HttpResponse.json({});
    });
    await openBusiness();

    await waitFor(() => expect(reads).toEqual({ cod: 1, supplies: 1, products: 1, expenses: 1 }));

    for (const name of plainRows) expect(await row(name)).toBeOnTheScreen();
    expect(screen.queryByRole('progressbar')).not.toBeOnTheScreen();
    expect(screen.queryByText(/Loading/)).not.toBeOnTheScreen();
  });

  it('adds nothing where the read failed', async () => {
    const reads = serve(() => HttpResponse.json({ error: 'Broken' }, { status: 500 }));
    await openBusiness();

    await act(() => jest.advanceTimersByTimeAsync(5000));
    expect(reads.cod).toBeGreaterThan(0);
    for (const name of plainRows) expect(await row(name)).toBeOnTheScreen();
    expect(screen.queryByText(/Broken|Could not/)).not.toBeOnTheScreen();
  });

  it('says nothing about invented figures when Shopify is not connected', async () => {
    serve(replying(filled));
    await openBusiness(meWithoutShopify);

    await act(() => jest.advanceTimersByTimeAsync(1000));
    for (const name of plainRows) expect(await row(name)).toBeOnTheScreen();
  });

  it('opens a page with what the tab already read, and does not read again on coming back', async () => {
    const reads = serve(replying(filled));
    await openBusiness();
    await row(/still with couriers/);

    await act(() => focusManager.setFocused(false));
    await act(() => focusManager.setFocused(true));
    await act(() => jest.advanceTimersByTimeAsync(100));
    expect(reads.cod).toBe(1);

    await press(/^Courier money/);
    expect(screen.getByLabelText('From 12 delivered parcels: Rs 41,500')).toBeOnTheScreen();
    await act(() => focusManager.setFocused(undefined));
  });

  it('opens each page when pressed', async () => {
    serve(replying(filled));
    await openBusiness();

    await fireEvent.press(await row(/^Packing supplies/));

    expect(await screen.findByText('In stock')).toBeOnTheScreen();
  });

  it('shows an inventory manager only packing supplies, and reads nothing else', async () => {
    const reads = serve(replying(filled));
    await openBusiness(meAs('inventory'));

    expect(await row('Packing supplies, 1 running low')).toBeOnTheScreen();
    await act(() => jest.advanceTimersByTimeAsync(1000));
    expect(reads).toEqual({ cod: 0, supplies: 1, products: 0, expenses: 0 });
    const others = ['Courier money', 'Shipping', 'Products', 'Costing', 'Stats', 'Expenses'];
    for (const name of [...others, 'Strategy', 'Marketing', 'Automation', 'Settings']) {
      expect(screen.queryByRole('button', { name: new RegExp(`^${name}`) })).not.toBeOnTheScreen();
    }
  });

  it('tells customer support, led there by a link, that it is not open to them', async () => {
    const reads = serve(replying(filled));
    await openBusiness(meAs('support'));

    expect(await screen.findByText('Not open to your role')).toBeOnTheScreen();
    await act(() => jest.advanceTimersByTimeAsync(1000));
    expect(reads).toEqual({ cod: 0, supplies: 0, products: 0, expenses: 0 });
  });
});
