/**
 * Saves how the real MarginKite server answers the app, for tests/serverReplies.test.ts.
 * docs/server-replies.md says when and how to run it.
 */
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { BASE, startServer, type Event } from './server.ts';

const FILE = join(import.meta.dirname, '..', '..', 'tests', 'serverReplies.json');

type Row = { gid: string; stage: string };
type Reply = { status: number; body: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Options = { headers?: Record<string, string>; method?: string };

const replies: Record<string, Reply> = {};
let token: string | undefined;

/** Asks the way the app does: a GET, or a change when there is a body. */
async function ask(path: string, body?: object, options: Options = {}): Promise<Reply> {
  const response = await fetch(BASE + path, {
    method: options.method ?? (body ? 'POST' : 'GET'),
    headers: {
      ...(body && { 'Content-Type': 'application/json', 'x-tj': '1' }),
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

function expectStatus(name: string, reply: Reply, expected: number[]) {
  if (expected.includes(reply.status)) return;
  throw new Error(`${name}: ${reply.status} ${JSON.stringify(reply.body)}`);
}

/** Asks and keeps the reply. */
async function record(name: string, path: string, body?: object, options?: Options) {
  const reply = await ask(path, body, options);
  expectStatus(name, reply, [200]);
  replies[name] = reply;
  return reply.body;
}

/** A change that the server does once, however often it arrives. */
const recordOnce = (name: string, path: string, body: object) =>
  record(name, path, body, { headers: { 'Idempotency-Key': randomUUID() } });

/** Only what the app reads: the rest is long and different every day. */
async function recordDashboard(name: string, query = '') {
  const all = await record(name, `/api/dashboard${query}`);
  const { storeId, generatedAt, connections, metaAccount, kpis } = all;
  // Two of the days say as much as all of them.
  const series = all.series.slice(-2);
  const body = { storeId, generatedAt, connections, metaAccount, kpis, series };
  replies[name] = { status: 200, body };
}

const newAccount = () => ({ email: `phone-${randomUUID()}@example.com`, password: randomUUID() });

async function logIn() {
  const account = newAccount();
  const names = { name: 'Phone', storeName: 'Phone Shop' };
  expectStatus('sign up', await ask('/auth/signup', { ...account, ...names }), [200]);
  const mobile = { headers: { 'x-mk-client': 'mobile' } };
  token = (await record('login', '/auth/login', account, mobile)).token;
  replies.login = { status: 200, body: { token: 'token' } };
  const { store } = await record('me', '/api/me');
  await record('switch store', '/api/stores/switch', { storeId: store.id });
}

/** Runs something as a new person of the team. */
async function asMember(role: string, read: () => Promise<unknown>) {
  const owner = token;
  const { body } = await ask('/api/team/invites', { role });
  const invite = new URL(body.link, BASE).searchParams.get('invite');
  const account = newAccount();
  const signUp = await ask('/auth/signup', { ...account, name: 'Member', invite });
  expectStatus('sign up with an invite', signUp, [200]);
  const mobile = { headers: { 'x-mk-client': 'mobile' } };
  token = (await ask('/auth/login', account, mobile)).body.token;
  await read();
  token = owner;
}

/** Customer support gets the same replies with the store's costs and profit taken out. */
const readAsSupport = (order: string) =>
  asMember('support', async () => {
    await record('me as support', '/api/me');
    await record('orders as support', '/api/ops/orders');
    await record('order as support', order);
    await record('service as support', '/api/ops/service');
    await record('products to sell as support', '/api/ops/new-order');
  });

/** An inventory manager gets counts, without what anything costs. */
const readAsInventory = (supply: string) =>
  asMember('inventory', async () => {
    await record('stock', '/api/desk/stock');
    await record('supplies as inventory', '/api/supplies');
    await record('supply history as inventory', `${supply}/history`);
  });

/** The server's own invented orders, shown until Shopify is connected. */
async function readSampleStore() {
  await recordDashboard('sample dashboard');
  const list = await record('sample orders', '/api/ops/orders');
  // One order of each stage says as much as all of them.
  const stages = new Map<string, Row>(list.rows.map((row: Row) => [row.stage, row]));
  replies['sample orders'] = { status: 200, body: { ...list, rows: [...stages.values()] } };
  for (const [stage, { gid }] of stages) {
    await record(`sample order: ${stage}`, orderPath(gid));
  }
}

const orderPath = (gid: string) => `/api/ops/orders/${gid.split('/').at(-1)}`;

const connect = async (name: string, values: object) =>
  expectStatus(name, await ask(`/api/connections/${name}`, { values }, { method: 'PUT' }), [200]);

async function connectStore() {
  await connect('shopify', {
    SHOPIFY_STORE: 'phone-shop.myshopify.com',
    SHOPIFY_ADMIN_TOKEN: 'shpat_invented',
  });
  await connect('postex', { POSTEX_TOKEN: 'invented' });
  await connect('meta', { META_ACCESS_TOKEN: 'invented', META_AD_ACCOUNT_ID: 'act_1234567890' });
}

async function prepareOrder(order: string, tell: (event: Event) => Promise<void>) {
  await tell('postexDown');
  await record('order while PostEx is down', `${order}?courier=postex`);
  await recordDashboard('dashboard while PostEx is down', '?refresh=1');
  await tell('postexUp');

  await record('order with a poor address', order);
  await record('service', '/api/ops/service');
  await record('cities', '/api/couriers/postex/cities?q=lah');
  await record('confirm', `${order}/confirm`, { on: true });
  await record('unconfirm', `${order}/confirm`, { on: false });
  await record('address ok', `${order}/address-ok`, {});
  const address = { address1: 'House 12, Street 4', address2: 'Model Town', city: 'Lahore' };
  await record('address', `${order}/address`, address);
  await record('remove coupon', `${order}/remove-coupon`, { code: 'ADVANCE10' });
  await record('order without its coupon', order);
  await record('put coupon back', `${order}/remove-coupon`, { code: 'ADVANCE10', undo: true });
  await recordOnce('advance', `${order}/advance`, { amount: 100, method: 'JazzCash' });
}

/** PostEx does not answer a booking. Returns when that was, which the server asks for the next time. */
async function loseBooking(
  order: string,
  booking: object,
  tell: (event: Event) => Promise<void>,
): Promise<string> {
  await tell('postexDown');
  expectStatus('booking without an answer', await ask(`${order}/book`, booking), [500]);
  await tell('postexUp');
  const { unclearBooking } = await record('order whose booking got no answer', order);
  expectStatus('booking again unwarned', await ask(`${order}/book`, booking), [400]);
  return unclearBooking.at;
}

async function bookOrder(order: string, tell: (event: Event) => Promise<void>) {
  await record('order to book with TCS', `${order}?courier=tcs`);
  const { payload } = (await record('order to book', `${order}?courier=postex`)).draft;
  const booking = {
    courier: 'postex',
    cityName: payload.cityName,
    cityConfirmed: true,
    customerName: payload.customerName,
    customerPhone: payload.customerPhone,
    deliveryAddress: payload.deliveryAddress,
    bookingWeight: payload.bookingWeight,
    items: payload.items,
    transactionNotes: '',
    // 300 less than is unpaid, as if the customer had paid that ahead.
    invoicePayment: payload.invoicePayment - 300,
  };
  const afterUnclear = await loseBooking(order, booking, tell);
  await tell('failToFulfill');
  await recordOnce('book', `${order}/book`, { ...booking, afterUnclear });
  await tell('postexDown');
  await record('booked order while PostEx is down', order);
  await tell('postexUp');
  await record('order whose parcel collects too little', order);

  await record('pickup', '/api/ops/pickup?courier=postex');

  const again = await ask(`${order}/book`, booking);
  expectStatus('booking twice', again, [400]);
  replies.refusal = again;
  await recordOnce('fulfill', `${order}/fulfill`, {});
}

async function finishOrder(order: string, tell: (event: Event) => Promise<void>) {
  await recordOnce('advance after booking', `${order}/advance`, {
    amount: 400,
    method: 'JazzCash',
  });
  await record('order whose parcel collects too much', order);
  await recordOnce('rebook', `${order}/rebook`, {});
  await tell('failDelivery');
  await record('order with a failed delivery', order);
  await record('orders with a failed delivery', '/api/ops/orders?refresh=1');
  await recordOnce('reattempt', `${order}/reattempt`, { remarks: 'Call first' });
  const { tracking } = await record('order to deliver again', order);
  await record('tracked parcel', `/api/couriers/track/${tracking}`);
  await readReports();
  await readStrategy();
  await tell('forgetParcel');
  const { followup } = await record('order to follow up', order);
  await recordOnce('follow up', '/api/ops/followups', {
    channel: 'whatsapp',
    items: [{ tracking, kind: followup.kind, title: followup.title, order: '#1042' }],
  });
  await record('order that was followed up', order);
  await record('orders with one followed up', '/api/ops/orders?refresh=1');
  await record('cancel parcel', `${order}/cancel-shipment`, { tracking });
  const { toCancel } = await record('order whose parcel was cancelled', order);
  await recordOnce('cancel', `${order}/cancel`, {
    reason: 'CUSTOMER',
    note: '',
    restock: true,
    notify: false,
    cancelPostex: true,
    parcels: toCancel.map((parcel: { tracking: string }) => parcel.tracking),
  });
  await record('cancelled order', order);
}

/** Takes two orders from a customer; PostEx does not answer the booking of the second. */
async function takeOrders(tell: (event: Event) => Promise<void>) {
  const { products } = await record('products to sell', '/api/ops/new-order');
  const order = {
    customer: { name: 'Sana Iqbal', phone: '0399 0000002', email: '' },
    address: { address1: 'House 12, Street 4, Model Town', city: 'Lahore' },
    lines: [{ variantId: products[0].variants[0].id, quantity: 1 }],
    shipping: 0,
    discount: null,
    payment: { type: 'cod', method: 'Bank transfer' },
    note: '',
    notify: false,
    book: true,
    courier: 'postex',
    cityName: 'Lahore',
  };
  await recordOnce('created', '/api/ops/new-order', order);
  await tell('postexDown');
  await recordOnce('created without a parcel', '/api/ops/new-order', order);
  await tell('postexUp');
  return `/api/ops/orders/${replies['created without a parcel']?.body.order.numericId}`;
}

async function checkMoney(tell: (event: Event) => Promise<void>) {
  await tell('payInPart');
  // Reading the orders again has the server ask PostEx again.
  expectStatus('orders again', await ask('/api/ops/orders?refresh=1'), [200]);
  const { payouts } = await record('courier money', '/api/cod');
  const received = { courier: 'postex', date: payouts[0].date, amount: 500 };
  await record('payout received', '/api/cod/payouts', received, { method: 'PUT' });
  await record('courier money with a payout checked', '/api/cod');
}

async function addProduct() {
  // As the app's form sends it. Photos are left out, as they go to another address of Shopify's.
  const price = { price: 1800, compareAtPrice: null, cost: 700, sku: '' };
  await record('product added', '/api/products/full', {
    title: 'Moon Ring',
    descriptionHtml: '<p>Real silver</p>',
    productType: 'Rings',
    tags: ['new'],
    status: 'DRAFT',
    tracked: true,
    options: [{ name: 'Size', values: ['Small', 'Large'] }],
    variants: [
      { ...price, values: ['Small'], stock: 0 },
      { ...price, values: ['Large'], stock: 7 },
    ],
    media: [],
  });
}

async function changeProduct() {
  const [{ numericId }] = await record('products', '/api/products');
  const path = `/api/products/${numericId}`;
  const { variants } = await record('product', path);
  const { id: variantId, inventoryItemId } = variants[0];
  const edit = { variantId, price: 2400, compareAtPrice: 2800, inventoryItemId, stock: 25 };
  await record('product changed', path, edit, { method: 'PATCH' });
  await record('product hidden', path, { status: 'DRAFT' }, { method: 'PATCH' });
  const { status, variants: after } = await record('product after its changes', path);
  if (status !== 'DRAFT' || after[0].stock !== 25) throw new Error('The product did not change');
}

/** While a parcel is on its way: without one the report on shipping is empty. */
async function readReports() {
  const { body } = await ask('/api/dashboard?refresh=1');
  const { storeId, connections, kpis } = body;
  const { scorecard, statuses, campaigns, funnel, sources, links, metaAccount } = body;
  const shared = { storeId, connections, kpis };
  replies.shipping = { status: 200, body: { ...shared, scorecard, statuses } };
  replies.marketing = {
    status: 200,
    body: { ...shared, campaigns: campaigns.slice(0, 2), funnel, sources, links, metaAccount },
  };
}

async function readStrategy() {
  await record('strategy', '/api/strategy?days=30');
}

async function readStats() {
  await record('months', '/api/monthly?months=3');
  const day = new Date().toISOString().slice(0, 10);
  const from = new Date(Date.now() - 6 * 86_400_000).toISOString().slice(0, 10);
  await record('period', `/api/stats/period?from=${from}&to=${day}`);
}

async function noteExpenses() {
  const today = new Date();
  // Far enough back for the change to leave earlier months as they were.
  const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 2, 1));
  const date = start.toISOString().slice(0, 10);
  const once = { date, item: 'Tape', category: 'Packaging', amount: 1500, note: '', repeat: null };
  const rent = {
    ...once,
    item: 'Rent',
    category: 'Other',
    repeat: { every: 'month', until: null },
  };
  const added = await recordOnce('expense added', '/api/expenses', once);
  const repeating = await recordOnce('repeating expense added', '/api/expenses', rent);
  const change = { ...rent, amount: 1800, scope: 'future' };
  await record('expense saved', `/api/expenses/${repeating.id}`, change, { method: 'PUT' });
  await record('expense stopped', `/api/expenses/${repeating.id}/stop`, {});
  await record('expenses', '/api/expenses?refresh=1');
  await record('expense deleted', `/api/expenses/${added.id}`, {}, { method: 'DELETE' });
}

/** What the server does by itself: a store manager asks for a change, and the owner approves it. */
async function automate() {
  const changed = {
    codLateDays: 12,
    courierRules: [{ when: 'codOver', value: 9000, courier: 'postex' }],
  };
  await record('settings saved', '/api/settings', changed, { method: 'PUT' });
  await asMember('manager', async () => {
    const wanted = { riskHold: true, senderName: 'Phone Desk' };
    await record('settings asked for', '/api/settings', wanted, { method: 'PUT' });
    await record('approvals as manager', '/api/approvals');
  });
  const { approvals } = await record('approvals', '/api/approvals');
  await record('approval given', `/api/approvals/${approvals[0].id}/approve`, {});
  await record('approvals decided', '/api/approvals');
  await record('addresses', '/api/postex/addresses');
  await record('check', '/api/ops/service/run', {});
  await record('service after a check', '/api/ops/service');
  const events = await record('activity', '/api/ops/activity');
  // One of each kind says as much as all of them.
  const kinds = new Map(events.map((event: { type: string }) => [event.type, event]));
  replies.activity = { status: 200, body: [...kinds.values()] };
}

/** Someone with a store of their own joins this one as well. */
async function acceptAsStranger(invite: string | null) {
  const owner = token;
  const account = newAccount();
  const names = { name: 'Stranger', storeName: 'Other Shop' };
  expectStatus('sign up', await ask('/auth/signup', { ...account, ...names }), [200]);
  const mobile = { headers: { 'x-mk-client': 'mobile' } };
  token = (await ask('/auth/login', account, mobile)).body.token;
  await record('invite accepted', '/api/invites/accept', { token: invite });
  token = owner;
}

/** The store itself and who works in it. */
async function runStore() {
  const currency = { name: 'Phone Shop', currency: 'PKR', timezone: 'Asia/Karachi' };
  await record('store saved', '/api/store', currency, { method: 'PUT' });
  const { body: made } = await ask('/api/team/invites', { role: 'staff' });
  const invite = new URL(made.link, BASE).searchParams.get('invite');
  await record('invitation', `/auth/invite?token=${invite}`);
  await acceptAsStranger(invite);
  await record('invite', '/api/team/invites', { role: 'staff' });
  replies.invite = { status: 200, body: { link: 'https://example.com/login?invite=made-up' } };
  const { members, invites } = await record('team', '/api/team');
  const member = members.find(({ role }: { role: string }) => role !== 'owner');
  await record('invite cancelled', `/api/team/invites/${invites[0].id}`, {}, { method: 'DELETE' });
  const path = `/api/team/members/${member.id}`;
  await record('role changed', path, { role: 'staff' }, { method: 'PUT' });
  await record('member removed', path, {}, { method: 'DELETE' });
  await record('me as the store', '/api/me');
}

async function keepCosts() {
  const cost = '/api/costing/items/RING-G';
  const gift = { key: 'gift', label: 'Gift box', lostOnReturn: false };
  const { rules } = await record('costing without costs', '/api/costing');
  const costFields = [...rules.costFields, gift];
  await record('cost rules', '/api/costing/rules', { ...rules, costFields }, { method: 'PUT' });
  const details = { purchase: 850.5, packaging: 300, shipping: 245, extras: { gift: 40 } };
  const priced = { ...details, markup: null, note: '', applyPrice: true, price: 2999 };
  await record('cost saved', cost, { ...priced, compareAtPrice: null }, { method: 'PUT' });
  await record('costing', '/api/costing');
  await record('costs sent', '/api/costing/sync-costs', {});
  // A markup of its own, and a cost that the rules no longer name.
  await ask('/api/costing/rules', rules, { method: 'PUT' });
  await ask(cost, { ...details, purchase: 1999.99, markup: 2.2 }, { method: 'PUT' });
  await record('costing with its own markup', '/api/costing');
  await record('cost removed', cost, {}, { method: 'DELETE' });
}

async function countSupplies() {
  const details = { name: 'Mailer bag', usePer: 'parcel', qtyPer: 1, unitCost: 3.5, lowAt: 50 };
  const added = await recordOnce('supply added', '/api/supplies', { ...details, onHand: 100 });
  const path = `/api/supplies/${added.id}`;
  await recordOnce('supply restocked', `${path}/restock`, { qty: 50, unitCost: 4, note: 'Market' });
  await record('supply counted', `${path}/count`, { count: 120.5, note: '' });
  await record('supply edited', path, { ...details, lowAt: 200 }, { method: 'PUT' });
  await record('supplies', '/api/supplies');
  await record('supply history', `${path}/history`);
  await readAsInventory(path);
  await record('supply removed', path, {}, { method: 'DELETE' });
}

/** Buys a label for the order PostEx did not answer about. */
async function buyLabel(order: string) {
  await connect('easypost', {
    EASYPOST_API_KEY: 'EZTKinvented',
    EASYPOST_FROM_STREET: '1 Main Street',
    EASYPOST_FROM_CITY: 'Karachi',
    EASYPOST_FROM_COUNTRY: 'PK',
  });
  const { draft, unclearBooking } = await record(
    'order to buy a label for',
    `${order}?courier=easypost`,
  );
  const { customerName, customerPhone, street1, cityName, bookingWeight, items } = draft.payload;
  const parcel = { customerName, customerPhone, street1, cityName, bookingWeight, items };
  const request = { ...parcel, country: 'US', zip: '78701', courier: 'easypost' };
  const { rates } = await record('prices', `${order}/rates`, request);
  await recordOnce('book with a label', `${order}/book`, {
    ...request,
    rate: rates[0].key,
    maxPrice: rates[0].price,
    afterUnclear: unclearBooking.at,
  });
}

/** Last, so that nothing happens afterwards that the server would tell this made-up phone about. */
async function chooseNotifications() {
  const device = { token: 'ExponentPushToken[made-up-phone]' };
  const kinds = ['orders', 'approvals'];
  await record('notifications chosen', '/api/push/device', { ...device, kinds }, { method: 'PUT' });
  await record('notifications stopped', '/api/push/device', device, { method: 'DELETE' });
}

const { stop, tell } = await startServer(resolve(process.argv[2] ?? ''));
try {
  await logIn();
  await readSampleStore();
  await connectStore();
  await record('me with Shopify', '/api/me');
  const { rows } = await record('orders', '/api/ops/orders?refresh=1');
  const order = orderPath(rows[0].gid);
  await prepareOrder(order, tell);
  await readAsSupport(order);
  await bookOrder(order, tell);
  await finishOrder(order, tell);
  const unclear = await takeOrders(tell);
  await checkMoney(tell);
  await buyLabel(unclear);
  // Before the product is hidden, which takes it out of the stock too.
  await countSupplies();
  await addProduct();
  await changeProduct();
  await keepCosts();
  await automate();
  await runStore();
  await noteExpenses();
  await readStats();
  const today = new Date().toISOString().slice(0, 10);
  await recordDashboard('dashboard', `?from=${today}&to=${today}&refresh=1`);
  await chooseNotifications();
  await record('log out', '/auth/logout', {});
  writeFileSync(FILE, JSON.stringify(replies, null, 2) + '\n');
  console.log(`Recorded ${Object.keys(replies).length} replies`);
} finally {
  stop();
}
