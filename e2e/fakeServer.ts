import { createFakeBusiness } from './business.ts';
import { fakeTracking, marketingReport, shippingReport } from './reports.ts';
import { fakeStrategy } from './strategy.ts';
import { fakeStock } from './stock.ts';
import { fakeStats } from './stats.ts';
import { printedPage } from './printedPage.ts';
import {
  booked,
  cancelled,
  confirmed,
  type FakeOrder,
  followedUp,
  newOrder,
  freshOrders,
  shippedAnotherWay,
  switchCoupon,
  withoutParcel,
} from './orders.ts';

export type Call = {
  method: string;
  path: string;
  query: URLSearchParams;
  /** The token the app sent, if any. */
  token?: string;
  /** Whether the app marked the call as its own, which the real server demands of every change. */
  marked?: boolean;
  body?: Record<string, unknown>;
};
export type Answer = { status: number; body: unknown };

const ok = (body: unknown): Answer => ({ status: 200, body });
const refused = (status: number, error: string): Answer => ({ status, body: { error } });

const TOKEN = 'e2e-session';
/** For whoever logs in with `stockEmail`, an inventory manager of the same store. */
const STOCK_TOKEN = 'e2e-stock-session';
const stockEmail = 'stock@example.com';
const storeId = 's1';
const live = { status: 'live' };
const cities = ['Karachi', 'Lahore', 'Lala Musa', 'Multan', 'Rawalpindi'];

/** The parcels PostEx has not collected yet. */
const waitingForRider = (orders: FakeOrder[]) =>
  orders.flatMap(({ order, tracking, px }) =>
    px?.group === 'unbooked'
      ? [
          {
            tracking,
            order: order.name,
            customer: order.address.name,
            city: order.address.city,
            cod: px.amount,
            status: 'Unbooked',
          },
        ]
      : [],
  );

const me = {
  user: { id: 'u1', email: 'sana@example.com', name: 'Sana Iqbal' },
  stores: [
    { id: storeId, name: 'Pearl House', role: 'owner' },
    { id: 's2', name: 'Second Shop', role: 'staff' },
  ],
  store: {
    id: storeId,
    name: 'Pearl House',
    role: 'owner',
    currency: 'PKR',
    timezone: 'Asia/Karachi',
  },
  connections: { shopify: { connected: true } },
  couriers: [{ id: 'postex', name: 'PostEx', connected: true, caps: { loadSheet: true } }],
};

function rowOf(fake: FakeOrder) {
  const { id, order, stage, flags, tracking, courier, courierName, followup, px } = fake;
  return {
    gid: `gid://shopify/Order/${id}`,
    name: order.name,
    createdAt: order.createdAt,
    customer: order.address.name,
    city: order.address.city,
    phone: order.address.phone,
    total: order.total,
    outstanding: order.outstanding,
    payment: 'COD',
    items: order.lines.map(({ qty, title }) => `${qty}× ${title}`).join(', '),
    stage,
    flags,
    tracking,
    courier,
    courierName,
    followup,
    px,
  };
}

function listOf(orders: FakeOrder[]) {
  const inStage = (stage: string) => orders.filter((order) => order.stage === stage).length;
  return {
    storeId,
    generatedAt: new Date().toISOString(),
    rows: orders.map(rowOf),
    counts: {
      to_confirm: inStage('to_confirm'),
      to_book: inStage('to_book'),
      flagged: orders.filter(({ flags }) => flags.length > 0).length,
    },
  };
}

const DAY_MS = 86_400_000;

/** Revenue that goes up and down over the last 30 days. */
const series = () =>
  Array.from({ length: 30 }, (_, index) => ({
    label: new Date(Date.now() - (29 - index) * DAY_MS).toISOString().slice(0, 10),
    revenue: 21_000 + index * 600 + ((index * 7) % 11) * 2_300,
  }));

const totalOf = (days: { revenue: number }[]) =>
  days.reduce((total, { revenue }) => total + revenue, 0);

const dashboard = (query: URLSearchParams) => ({
  storeId,
  from: query.get('from'),
  to: query.get('to'),
  generatedAt: new Date().toISOString(),
  connections: { shopify: live, meta: live, postex: live, orders: live, adSpend: live },
  series: query.get('from') ? null : series(),
  ...marketingReport,
  scorecard: shippingReport.scorecard,
  statuses: shippingReport.statuses,
  kpis: {
    ...shippingReport.kpis,
    ...marketingReport.kpis,
    orders: 12,
    revenue: query.get('from') ? 45600 : totalOf(series()),
    // The day's, or that of the campaigns together.
    spend: query.get('from') === query.get('to') ? 3000 : 42_000,
  },
});

const ring = {
  title: 'Pearl Ring',
  image: null,
  variants: [
    { id: 'ring-gold', title: 'Gold', price: 2500, sku: 'RING-G', stock: 9 },
    { id: 'ring-silver', title: 'Silver', price: 2200, sku: 'RING-S', stock: 4 },
  ],
};
const newOrderSetup = {
  products: [ring],
  discounts: {
    available: true,
    codes: [{ code: 'EID10', kind: 'percent', value: 10, summary: '10% off', allItems: true }],
  },
  methods: ['Bank transfer', 'Easypaisa', 'JazzCash', 'Raast', 'Cash', 'Other'],
  couriers: [{ id: 'postex', name: 'PostEx' }],
};

const labelPrices = {
  rates: [
    {
      key: 'USPS|Ground',
      carrier: 'USPS',
      service: 'Ground',
      price: 7.42,
      currency: 'USD',
      days: 5,
    },
    { key: 'UPS|Express', carrier: 'UPS', service: 'Express', price: 31, currency: 'USD', days: 1 },
  ],
  pick: 'USPS|Ground',
  rule: 'cheapest',
};

type OrderSent = {
  customer: { name: string; phone: string };
  address: { address1: string; city: string };
  lines: { variantId: string; quantity: number }[];
  cityName?: string;
  discount: { value: number } | null;
};

/** What an action answers, and the order as it is afterwards. */
type Done = { answer: Answer; becomes?: FakeOrder };
type Action = (order: FakeOrder, body: Record<string, unknown>) => Done;

/** Sells only what the phone test picks, at the price it was shown. */
const buyLabel: Action = (order, { rate, maxPrice, bookingWeight }) => {
  if (rate !== 'UPS|Express' || maxPrice !== 31 || bookingWeight !== 2) {
    return { answer: refused(400, 'The app bought the wrong label.') };
  }
  const tracking = `EP-${order.id}`;
  const easypost = { courier: 'easypost', courierName: 'EasyPost' };
  const service = 'UPS Express';
  return {
    answer: ok({ tracking, ...easypost, service, fulfilled: true, fulfillError: null }),
    becomes: { ...booked(order, tracking), ...easypost },
  };
};

const actions: Record<string, Action> = {
  confirm: (order, { on }) => ({
    answer: ok({ ok: true }),
    becomes: on ? confirmed(order) : { ...order, confirmed: false, stage: 'to_confirm' },
  }),
  rates: (order, { courier, bookingWeight }) =>
    courier === 'easypost' && bookingWeight === 2
      ? { answer: ok(labelPrices) }
      : { answer: refused(400, 'The app asked for the wrong prices.') },
  book: (order, body) => {
    if (body.courier === 'easypost') return buyLabel(order, body);
    const { courier, cityName, invoicePayment, afterUnclear } = body;
    // Several orders at once are booked as they are saved.
    const isAsSaved = courier === undefined && !order.unclearBooking;
    const isRight =
      isAsSaved ||
      (afterUnclear === order.unclearBooking?.at &&
        courier === 'postex' &&
        cities.includes(String(cityName)) &&
        invoicePayment === order.order.outstanding);
    if (!isRight) return { answer: refused(400, 'The app sent a wrong booking.') };
    if (order.losesBooking && !order.unclearBooking) {
      const reason = 'PostEx did not answer';
      const flags = [{ tone: 'bad', text: 'May already be booked: check PostEx' }];
      const unclearBooking = { at: new Date().toISOString(), courierName: 'PostEx', reason };
      return { answer: refused(500, reason), becomes: { ...order, unclearBooking, flags } };
    }
    const tracking = `PX-${order.id}`;
    return {
      answer: ok({ tracking, courierName: 'PostEx', fulfilled: true, fulfillError: null }),
      becomes: booked(order, tracking),
    };
  },
  'remove-coupon': (order, { code, undo }) => {
    const coupon = order.order.discounts?.find(({ name }) => name === code);
    const isRemoved = Boolean(coupon?.removed);
    if (!coupon || isRemoved !== Boolean(undo)) {
      return { answer: refused(400, 'The app named the wrong coupon.') };
    }
    const becomes = switchCoupon(order, !undo);
    const { total, outstanding } = becomes.order;
    return { answer: ok({ total, outstanding, codFix: null }), becomes };
  },
  fulfill: (order, { tracking }) =>
    tracking && !order.fulfilled
      ? { answer: ok({ tracking }), becomes: shippedAnotherWay(order) }
      : { answer: refused(400, 'The app sent no tracking number.') },
  cancel: (order, { parcels }) => {
    const expected = (order.toCancel ?? []).map(({ tracking }) => tracking);
    if (String(parcels) !== String(expected)) {
      return { answer: refused(400, 'The app named the wrong parcels.') };
    }
    const results = [
      ...expected.map((tracking) => `PostEx ${tracking} cancelled`),
      'Shopify order cancelled',
    ];
    return { answer: ok({ results, pending: false }), becomes: cancelled(order) };
  },
  'cancel-shipment': (order, { tracking }) =>
    order.toCancel?.some((parcel) => parcel.tracking === tracking)
      ? { answer: ok({ ok: true }), becomes: withoutParcel(order, tracking) }
      : { answer: refused(400, 'The app named the wrong parcel.') },
  reattempt: (order) => ({
    answer: ok({ tracking: order.tracking, warning: null }),
    becomes: order.attempt
      ? {
          ...order,
          attempt: {
            ...order.attempt,
            open: false,
            canAdvise: false,
            advice: { at: new Date().toISOString() },
          },
        }
      : undefined,
  }),
};

/**
 * Stands in for the MarginKite server while the built app is tested on a device. It keeps orders in memory
 * and has nothing behind it: no store, no courier. Logging in starts again with the same orders.
 */
const costs = ['unitCost', 'value'];
const withoutCosts = (body: unknown): unknown =>
  JSON.parse(JSON.stringify(body, (key, value) => (costs.includes(key) ? undefined : value)));

/** What an inventory manager may open: counts, without costs. */
function forStock(method: string, path: string, business: ReturnType<typeof createFakeBusiness>) {
  if (path === '/api/me') return ok({ ...me, store: { ...me.store, role: 'inventory' } });
  if (path === '/api/desk/stock') return ok(fakeStock);
  const isOpen = method === 'GET' && path.startsWith('/api/supplies');
  const answer = isOpen && business(method, path, {});
  if (answer) return { ...answer, body: withoutCosts(answer.body) };
  return refused(403, "Inventory manager can't open this.");
}

export function createFakeServer() {
  let orders = freshOrders();
  let business = createFakeBusiness();

  function logIn(body: Call['body']): Answer {
    if (body?.password !== 'right-password') return refused(401, 'Wrong email or password.');
    orders = freshOrders();
    business = createFakeBusiness();
    return ok({ token: body.email === stockEmail ? STOCK_TOKEN : TOKEN });
  }

  function change(id: string, name: string, body: Call['body']): Answer {
    const order = orders.find((candidate) => candidate.id === id);
    const action = actions[name];
    if (!order || !action) return refused(404, `The fake server cannot do "${name}" to ${id}.`);
    const { answer, becomes } = action(order, body ?? {});
    if (becomes) orders = orders.map((candidate) => (candidate === order ? becomes : candidate));
    return answer;
  }

  function followUp(body: Call['body']): Answer {
    const items = Array.isArray(body?.items) ? body.items : [];
    const isAsked = ({ tracking }: FakeOrder) => items.some((item) => item.tracking === tracking);
    if (!orders.some(isAsked)) return refused(400, 'The app named no parcel it was asked about.');
    orders = orders.map((order) => (isAsked(order) ? followedUp(order) : order));
    return ok({ ok: true, count: items.length });
  }

  /** Knows only what the phone test orders: gold rings, with or without a percentage off, booked right away. */
  function takeOrder(body: Call['body']): Answer {
    const { customer, address, lines, cityName, discount } = body as unknown as OrderSent;
    if (lines[0]?.variantId !== 'ring-gold' || !cities.includes(String(cityName))) {
      return refused(400, 'The app sent a wrong order.');
    }
    const total = 2500 * lines[0].quantity * (1 - (discount?.value ?? 0) / 100);
    const id = '1043';
    const order = booked(
      newOrder(id, { ...customer, ...address }, 'Pearl Ring', total),
      `PX-${id}`,
    );
    orders = [order, ...orders];
    return ok({
      order: { numericId: id, name: `#${id}`, total, outstanding: total },
      advance: 0,
      booking: {
        tracking: `PX-${id}`,
        courierName: 'PostEx',
        fulfilled: true,
        fulfillError: null,
      },
      bookError: null,
    });
  }

  function read(path: string, query: URLSearchParams): Answer {
    const search = (query.get('q') ?? '').toLowerCase();
    if (path === '/api/me') return ok(me);
    if (path === '/api/dashboard') return ok(dashboard(query));
    if (path === '/api/ops/orders') return ok(listOf(orders));
    if (path === '/api/ops/service')
      return ok({
        autoBook: false,
        settings: { notifyCustomer: false, postexWhatsapp: '0300 7654321' },
        contactDefaults: { name: 'Pearl House', email: 'care@example.com', phone: '0300 1112223' },
      });
    if (path === '/api/ops/new-order') return ok(newOrderSetup);
    if (path === '/api/ops/pickup') return ok(waitingForRider(orders));
    if (path === '/api/couriers/postex/label')
      return ok(printedPage(`Label ${query.get('tracking')}`));
    if (path === '/api/couriers/postex/cities')
      return ok(cities.filter((city) => city.toLowerCase().includes(search)));
    const order = orders.find(({ id }) => path === `/api/ops/orders/${id}`);
    return order ? ok({ storeId, ...order }) : refused(404, `The fake server has no ${path}.`);
  }

  return function answer({ method, path, query, token, marked, body }: Call): Answer {
    if (method !== 'GET' && !marked)
      return refused(403, 'The call does not say it is from the app.');
    if (path === '/auth/login') return logIn(body);
    if (token !== TOKEN && token !== STOCK_TOKEN) return refused(401, 'Please log in.');
    if (path === '/auth/logout') return ok({ ok: true });
    if (token === STOCK_TOKEN) return forStock(method, path, business);
    const [, id, name] = path.match(/^\/api\/ops\/orders\/(\d+)\/([a-z-]+)$/) ?? [];
    if (method === 'POST' && id && name) return change(id, name, body);
    if (method === 'POST' && path === '/api/ops/new-order') return takeOrder(body);
    if (method === 'POST' && path === '/api/ops/followups') return followUp(body);
    if (method === 'POST' && path === '/api/couriers/postex/load-sheet')
      return Array.isArray(body?.tracking) && body.tracking.length
        ? ok(printedPage('Load sheet'))
        : refused(400, 'The app named no parcels.');
    const aboutBusiness = business(method, path, body ?? {});
    if (aboutBusiness) return aboutBusiness;
    const other =
      fakeStats(method, path, query) ?? fakeTracking(method, path) ?? fakeStrategy(method, path);
    if (other) return other;
    return method === 'GET' ? read(path, query) : refused(404, `The fake server has no ${path}.`);
  };
}
