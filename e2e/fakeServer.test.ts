import { loginReply, meReply, okReply } from '@/features/auth/schemas';
import { dashboardReply, taskCountsReply } from '@/features/home/schemas';
import { expenseSavedReply, expensesReply } from '@/features/expenses/api';
import { marketingReport } from '@/features/marketing/api';
import { shippingReport, trackReply } from '@/features/shipping/api';
import { type Figures, monthsReply, periodReply } from '@/features/stats/api';
import { movesReply, suppliesReply } from '@/features/supplies/api';
import { productReply, productsReply } from '@/features/products/api';
import { moneyReply } from '@/features/courier-money/api';
import { createdReply, setupReply } from '@/features/orders/create/schemas';
import { pricesReply } from '@/features/orders/detail/booking/label/api';
import { followUpReply } from '@/features/orders/detail/followup/useMarkFollowedUp';
import { detailReply } from '@/features/orders/detail/schemas';
import { pickupReply } from '@/features/pickup/schemas';
import { ordersReply } from '@/features/orders/schemas';

import { type Call, createFakeServer } from './fakeServer';

const query = new URLSearchParams();

const booking = (invoicePayment: number) => ({
  courier: 'postex',
  cityName: 'Lahore',
  invoicePayment,
});

/** A fake server and a person logged in to it. */
function loggedIn() {
  const answer = createFakeServer();
  const password = 'right-password';
  const login = answer({
    method: 'POST',
    path: '/auth/login',
    query,
    marked: true,
    body: { password },
  });
  const { token } = loginReply.parse(login.body);
  const call = (method: string, pathAndQuery: string, body?: Call['body']) => {
    const [path = '', asked] = pathAndQuery.split('?');
    return answer({ method, path, query: new URLSearchParams(asked), token, marked: true, body });
  };
  const order = (id: string) => detailReply.parse(call('GET', `/api/ops/orders/${id}`).body);
  return { call, order };
}

describe('the fake server of the device tests', () => {
  it('answers every screen the way the app reads it', () => {
    const { call } = loggedIn();

    expect(() => meReply.parse(call('GET', '/api/me').body)).not.toThrow();
    expect(() => dashboardReply.parse(call('GET', '/api/dashboard').body)).not.toThrow();
    expect(() => okReply.parse(call('POST', '/auth/logout').body)).not.toThrow();
    const list = call('GET', '/api/ops/orders').body;
    expect(taskCountsReply.parse(list).counts).toEqual({ to_confirm: 2, to_book: 2, flagged: 2 });
    for (const { gid } of ordersReply.parse(list).rows) {
      const one = call('GET', `/api/ops/orders/${gid.split('/').pop()}`);
      expect(() => detailReply.parse(one.body)).not.toThrow();
    }
  });

  it('lets nobody in without the password, a session or the mark of the app', () => {
    const answer = createFakeServer();
    const login = { method: 'POST', path: '/auth/login', query, body: { password: 'wrong' } };

    expect(answer({ ...login, marked: true }).status).toBe(401);
    expect(answer(login).status).toBe(403);
    expect(answer({ method: 'GET', path: '/api/me', query }).status).toBe(401);
  });

  it('remembers that the courier was asked about a parcel', () => {
    const { call, order } = loggedIn();
    const ask = (tracking: string) =>
      call('POST', '/api/ops/followups', { channel: 'copy', items: [{ tracking }] });

    expect(ask('PX-0').status).toBe(400);
    expect(followUpReply.parse(ask('PX-1038').body)).toEqual({ ok: true });

    expect(order('1038').followup).toMatchObject({ due: false, sent: [{}] });
  });

  it('books an order as it is saved, for several at once', () => {
    const { call, order } = loggedIn();

    expect(call('POST', '/api/ops/orders/1039/book', {}).status).toBe(200);

    expect(order('1039').tracking).toBe('PX-1039');
  });

  it('takes an order from confirmed to booked to cancelled', () => {
    const { call, order } = loggedIn();

    call('POST', '/api/ops/orders/1042/confirm', { on: true });
    expect(order('1042')).toMatchObject({ stage: 'to_book', confirmed: true });
    call('POST', '/api/ops/orders/1042/book', booking(4500));
    expect(order('1042')).toMatchObject({
      stage: 'in_transit',
      tracking: 'PX-1042',
      courier: 'postex',
    });
    expect(
      call('POST', '/api/ops/orders/1042/cancel', { parcels: ['PX-1042'] }).body,
    ).toMatchObject({
      results: ['PostEx PX-1042 cancelled', 'Shopify order cancelled'],
    });
    expect(order('1042')).toMatchObject({ stage: 'cancelled', toCancel: [] });
  });

  it('hands out a label that is a PDF', () => {
    const { body } = loggedIn().call('GET', '/api/couriers/postex/label');

    expect(new TextDecoder().decode(body as Uint8Array)).toMatch(/^%PDF-1\.4[\s\S]*%%EOF\n$/);
  });

  it('lists the parcels the rider still has to collect, as the app reads them', () => {
    const { call } = loggedIn();
    const waiting = () => pickupReply.parse(call('GET', '/api/ops/pickup').body);
    const before = waiting().length;
    expect(before).toBeGreaterThan(0);

    call('POST', '/api/ops/orders/1042/confirm', { on: true });
    call('POST', '/api/ops/orders/1042/book', booking(4500));

    expect(waiting()).toHaveLength(before + 1);
    expect(waiting()).toContainEqual(expect.objectContaining({ order: '#1042', cod: 4500 }));
  });

  it('changes the stock, price and status of a product', () => {
    const { call } = loggedIn();
    const product = () => productReply.parse(call('GET', '/api/products/7002').body);
    const { id: variantId, inventoryItemId } = product().variants[0]!;
    const edit = { variantId, price: 1100, compareAtPrice: 1300, inventoryItemId, stock: 6 };

    call('PATCH', '/api/products/7002', edit);
    call('PATCH', '/api/products/7002', { status: 'DRAFT' });

    expect(product()).toMatchObject({ status: 'DRAFT', variants: [{ price: 1100, stock: 6 }] });
    const all = productsReply.parse(call('GET', '/api/products').body);
    expect(all.find(({ numericId }) => numericId === '7002')).toMatchObject({ totalInventory: 6 });
  });

  it('knows how parcels and ads turned out, and where a parcel is', () => {
    const { call } = loggedIn();
    const report = call('GET', '/api/dashboard?from=2026-01-01&to=2026-01-15').body;
    expect(() => shippingReport.parse(report)).not.toThrow();
    expect(() => marketingReport.parse(report)).not.toThrow();
    expect(() => trackReply.parse(call('GET', '/api/couriers/track/PX-10001').body)).not.toThrow();
  });

  it('sold the same in a month as on all of its days', () => {
    const { call } = loggedIn();
    const { months } = monthsReply.parse(call('GET', '/api/monthly?months=3').body);
    const last = months[1] as Figures & { month: string };
    const [year = 0, month = 0] = last.month.split('-').map(Number);
    const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const days = `from=${last.month}-01&to=${last.month}-${length}`;
    const period = periodReply.parse(call('GET', `/api/stats/period?${days}`).body);

    expect(months).toHaveLength(3);
    expect(period.series).toHaveLength(length);
    expect(period.series.reduce((total, { revenue }) => total + revenue, 0)).toBe(period.revenue);
    expect(last).toMatchObject({ revenue: period.revenue, orders: period.orders });
  });

  it('keeps the expenses', () => {
    const { call } = loggedIn();
    const all = () => expensesReply.parse(call('GET', '/api/expenses').body);
    const before = all().items.length;
    const tape = { item: 'Tape', category: 'Packaging', amount: 1500, note: '', repeat: null };

    const added = expenseSavedReply.parse(call('POST', '/api/expenses', tape).body);
    expect(all().items[0]).toMatchObject({ item: 'Tape', amount: 1500 });
    call('PUT', `/api/expenses/${added.id}`, { ...tape, amount: 1600 });
    expect(all().items[0]).toMatchObject({ amount: 1600 });
    call('DELETE', `/api/expenses/${added.id}`);
    expect(all().items).toHaveLength(before);
  });

  it('keeps count of the supplies', () => {
    const { call } = loggedIn();
    const all = () => suppliesReply.parse(call('GET', '/api/supplies').body).supplies;
    const path = `/api/supplies/${all()[0]!.id}`;

    call('POST', `${path}/restock`, { qty: 100 });
    call('POST', `${path}/count`, { count: 130 });

    expect(all()[0]).toMatchObject({ onHand: 130, low: false });
    const { moves } = movesReply.parse(call('GET', `${path}/history`).body);
    expect(moves.slice(0, 2).map(({ qty }) => qty)).toEqual([-10, 100]);
    call('DELETE', path);
    expect(all()).toHaveLength(1);
  });

  it('remembers what reached the bank', () => {
    const { call } = loggedIn();
    const money = () => moneyReply.parse(call('GET', '/api/cod').body);
    const [payout] = money().payouts;
    expect(payout).toMatchObject({ received: null, diff: null });

    call('PUT', '/api/cod/payouts', { ...payout, amount: 46_000 });

    expect(money().payouts[0]).toMatchObject({ received: 46_000, diff: -200 });
  });

  it('sells a label only for the parcel and the price that were shown', () => {
    const { call, order } = loggedIn();
    const ask = (name: string, body: object) =>
      call('POST', `/api/ops/orders/1036/${name}`, body as Call['body']);
    const parcel = { courier: 'easypost', bookingWeight: 2 };

    expect(ask('rates', { ...parcel, bookingWeight: 0.5 }).status).toBe(400);
    expect(pricesReply.parse(ask('rates', parcel).body).rates).toHaveLength(2);
    expect(ask('book', { ...parcel, rate: 'UPS|Express', maxPrice: 7.42 }).status).toBe(400);
    expect(ask('book', { ...parcel, rate: 'UPS|Express', maxPrice: 31 }).status).toBe(200);
    expect(order('1036')).toMatchObject({ booked: true, tracking: 'EP-1036' });
  });

  it('loses the first booking of one order, and books over it only for someone who saw that', () => {
    const { call, order } = loggedIn();
    const book = (body: object) => call('POST', '/api/ops/orders/1041/book', body as Call['body']);

    expect(book(booking(1200)).status).toBe(500);

    const { stage, unclearBooking } = order('1041');
    expect(stage).toBe('to_book');
    expect(unclearBooking).toMatchObject({ courierName: 'PostEx' });
    expect(book(booking(1200)).status).toBe(400);
    expect(book({ ...booking(1200), afterUnclear: unclearBooking?.at }).status).toBe(200);
    expect(order('1041')).toMatchObject({ tracking: 'PX-1041', unclearBooking: null });
  });

  it("refuses a wrong amount to collect and parcels that are not the order's", () => {
    const { call } = loggedIn();

    expect(call('POST', '/api/ops/orders/1042/book', booking(1)).status).toBe(400);
    expect(call('POST', '/api/ops/orders/1042/cancel', { parcels: ['PX-9'] }).status).toBe(400);
  });

  it('cancels one of two parcels and keeps the order', () => {
    const { call, order } = loggedIn();
    const cancel = (tracking: string) =>
      call('POST', '/api/ops/orders/1038/cancel-shipment', { tracking }).status;

    expect(cancel('PX-9')).toBe(400);
    expect(cancel('PX-1038-B')).toBe(200);

    expect(order('1038')).toMatchObject({
      stage: 'in_transit',
      toCancel: [{ tracking: 'PX-1038' }],
    });
  });

  it('marks an order fulfilled with the number of its own courier', () => {
    const { call, order } = loggedIn();
    const fulfil = (body: Call['body']) =>
      call('POST', '/api/ops/orders/1039/fulfill', body).status;

    expect(fulfil({})).toBe(400);
    expect(fulfil({ tracking: 'LE-1039' })).toBe(200);

    expect(order('1039')).toMatchObject({ stage: 'fulfilled', booked: false });
  });

  it('takes a coupon off once, and puts it back', () => {
    const { call, order } = loggedIn();
    const change = (body: Call['body']) =>
      call('POST', '/api/ops/orders/1039/remove-coupon', body).status;

    expect(change({ code: 'OTHER' })).toBe(400);
    expect(change({ code: 'ADVANCE10' })).toBe(200);
    expect(order('1039').order).toMatchObject({ total: 3000, outstanding: 3000 });
    expect(change({ code: 'ADVANCE10' })).toBe(400);
    expect(change({ code: 'ADVANCE10', undo: true })).toBe(200);
    expect(order('1039').order).toMatchObject({ total: 2700, outstanding: 2700 });
  });

  it('takes a new order at the price it offered, and lists it', () => {
    const { call, order } = loggedIn();
    const { products } = setupReply.parse(call('GET', '/api/ops/new-order').body);
    const variantId = products[0]?.variants[0]?.id;
    const sent = {
      customer: { name: 'Sana', phone: '03001234567' },
      address: { address1: 'House 12', city: 'Lahore' },
      lines: [{ variantId, quantity: 2 }],
      discount: { value: 10 },
    };

    expect(call('POST', '/api/ops/new-order', sent).status).toBe(400);
    const reply = call('POST', '/api/ops/new-order', { ...sent, cityName: 'Lahore' });

    expect(createdReply.parse(reply.body).order).toMatchObject({ name: '#1043', total: 4500 });
    expect(order('1043')).toMatchObject({ stage: 'in_transit', booked: true });
  });

  it('starts again with the same orders at every login', () => {
    const { call } = loggedIn();
    call('POST', '/api/ops/orders/1042/confirm', { on: true });
    call('POST', '/auth/login', { password: 'right-password' });

    const { rows } = ordersReply.parse(call('GET', '/api/ops/orders').body);
    expect(rows[0]).toMatchObject({ name: '#1042', stage: 'to_confirm' });
  });
});
