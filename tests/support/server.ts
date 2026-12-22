import { http, HttpResponse, type JsonBodyType } from 'msw';
import { setupServer } from 'msw/node';

import { config } from '@/shared/config';

export const server = setupServer();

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
