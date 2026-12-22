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
};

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
