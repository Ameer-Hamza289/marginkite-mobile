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

/** What `GET /api/ops/orders` answers; the app's Home only reads the counts. */
export const orderCounts = { counts: { to_confirm: 4, to_book: 2, flagged: 1 } };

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
  get('/api/ops/orders', reply(orderCounts)),
];

export const server = setupServer(...signedInHandlers);
