import { http, HttpResponse, type JsonBodyType } from 'msw';
import { setupServer } from 'msw/node';

import { config } from '@/shared/config';

export const url = (path: string) => `${config.apiUrl}${path}`;

export const reply =
  (body: JsonBodyType, status = 200) =>
  () =>
    HttpResponse.json(body, { status });

export const get = (path: string, resolver: Parameters<typeof http.get>[1]) =>
  http.get(url(path), resolver);

export const post = (path: string, resolver: Parameters<typeof http.post>[1]) =>
  http.post(url(path), resolver);

export const put = (path: string, resolver: Parameters<typeof http.put>[1]) =>
  http.put(url(path), resolver);

export const patch = (path: string, resolver: Parameters<typeof http.patch>[1]) =>
  http.patch(url(path), resolver);

export const remove = (path: string, resolver: Parameters<typeof http.delete>[1]) =>
  http.delete(url(path), resolver);

/** What `GET /api/me` answers, as the server builds it. */
export const me = {
  user: { id: 'u1', email: 'sana@example.com', name: 'Sana Iqbal' },
  stores: [
    { id: 's1', name: 'Pearl House', role: 'owner' },
    { id: 's2', name: 'Second Shop', role: 'staff' },
  ],
  store: {
    id: 's1',
    name: 'Pearl House',
    currency: 'PKR',
    timezone: 'Asia/Karachi',
    role: 'owner',
  },
  connections: { shopify: { connected: true } },
};

/** The same person before Shopify is connected. */
export const meWithoutShopify = { ...me, connections: { shopify: { connected: false } } };

/** The same person with another role in the open store. */
export const meAs = (role: string) => ({ ...me, store: { ...me.store, role } });

type Source = { status: 'live' | 'demo' | 'error'; error: string | null };
const live: Source = { status: 'live', error: null };

/** What `GET /api/dashboard` answers, cut down to the parts the app reads. */
export const dashboard = {
  connections: { shopify: live, meta: live, postex: live },
  sample: null,
  kpis: { orders: 12, revenue: 45600, spend: 3000, returnRate: 0.125 },
};

/** One row of `GET /api/ops/orders`, cut down to the parts the app reads. */
export const order = {
  gid: 'gid://shopify/Order/1042',
  name: '#1042',
  createdAt: '2026-01-15T09:00:00Z',
  customer: 'Ayesha Khan',
  city: 'Lahore',
  phone: '+923001234567',
  total: 4500,
  outstanding: 4500,
  payment: 'COD',
  items: '1× Pearl Watch',
  stage: 'to_confirm',
  flags: [] as { tone: 'bad' | 'warn'; text: string }[],
  tracking: null as string | null,
};

/** What `GET /api/ops/orders` answers: the rows and, for Home, the counts. */
export const orderList = {
  rows: [
    order,
    {
      ...order,
      gid: 'gid://shopify/Order/1041',
      name: '#1041',
      customer: 'Bilal Ahmed',
      phone: '+923217654321',
      city: 'Karachi',
      stage: 'to_book',
      payment: 'Prepaid',
      flags: [{ tone: 'bad' as const, text: 'Auto-booking failed' }],
    },
  ],
  counts: { to_confirm: 4, to_book: 2, flagged: 1 },
};

/** Answers like the server: dated with the days asked for and the moment it was made. */
export const answerDashboard =
  (changes: object = {}) =>
  ({ request }: { request: Request }) => {
    const from = new URL(request.url).searchParams.get('from');
    return HttpResponse.json({
      ...dashboard,
      from,
      to: from,
      generatedAt: new Date().toISOString(),
      ...changes,
    });
  };

/** The answers a signed-in screen gets unless a test says otherwise. */
const signedInHandlers = [
  get('/api/me', reply(me)),
  get('/api/dashboard', answerDashboard()),
  get('/api/ops/orders', reply(orderList)),
];

export const server = setupServer(...signedInHandlers);

/** What `GET /api/ops/orders/:id` answers, cut down to the parts the app reads. */
export const orderDetail = {
  order: {
    name: '#1042',
    createdAt: '2026-01-15T09:00:00Z',
    total: 4500,
    outstanding: 4000,
    advance: 500,
    tags: ['confirmed'],
    lines: [{ title: 'Pearl Watch', variant: 'Gold', qty: 1, price: 4500 }],
    address: {
      name: 'Ayesha Khan',
      phone: '0300 1234567',
      address1: 'House 12, Model Town',
      address2: '',
      city: 'Lahore',
      province: 'Punjab',
    },
    customerOrders: 3,
  },
  stage: 'in_transit',
  flags: [{ tone: 'warn', text: 'Delivery failed: Customer not answering' }],
  tracking: 'PX-889',
  courierName: 'PostEx',
  px: { status: 'Delivery Under Review', amount: 4000 },
  risk: { level: 'high', reasons: [{ text: 'Two returns before', points: 30 }] },
  economics: {
    outcome: 'pending',
    final: false,
    profit: null as number | null,
    ifDelivered: 1800 as number | undefined,
    ifReturned: -350 as number | undefined,
    estimated: ['courier fees (usual fee for this courier)'],
    costMissing: false,
  },
  trackingInfo: {
    history: [
      { message: 'Booked', at: '2026-01-15 14:03:11' },
      { message: 'Attempt Made: CNA', at: '2026-01-17T06:00:00Z' },
    ],
  },
  trackUrl: 'https://postex.pk/tracking?cn=PX-889',
  activity: [{ at: '2026-01-15T10:00:00Z', message: '#1042 confirmed' }],
};

/**
 * What the Business tab reads on the way to its pages, answered with nothing that needs a look. Used before a
 * test's own answers, which then come first.
 */
export const quietBusiness = [
  get(
    '/api/cod',
    reply({
      couriers: [],
      problems: [],
      payouts: [],
      lateDays: 10,
      totals: { owed: 0, owedCount: 0, net: 0, late: 0, lateAmt: 0, short: 0, shortAmt: 0 },
      tax: { rate: 0, since: '2025-07-01', codPaid: 0, withheld: 0 },
      noPayoutData: [],
    }),
  ),
  get('/api/supplies', reply({ supplies: [] })),
  get('/api/products', reply([])),
  get(
    '/api/expenses',
    reply({
      items: [],
      recurring: [],
      categories: [],
      months: [],
      sales: null,
      metaConnected: false,
      metaError: null,
    }),
  ),
];
