import { delay, HttpResponse } from 'msw';
import { z } from 'zod';

import { ApiError, request } from '@/shared/api';

import { get, post, reply, server } from '../../../../tests/support/server';

const schema = z.object({ name: z.string() });
const failure = async (promise: Promise<unknown>) => {
  const error = await promise.then(
    () => undefined,
    (thrown: unknown) => thrown,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
};

describe('request', () => {
  it('returns the reply once it matches the schema, sending the token', async () => {
    let sent: Headers | undefined;
    server.use(
      get('/api/thing', ({ request: incoming }) => {
        sent = incoming.headers;
        return HttpResponse.json({ name: 'Sana' });
      }),
    );

    await expect(request('/api/thing', { schema, token: 'abc' })).resolves.toEqual({
      name: 'Sana',
    });
    expect(sent?.get('authorization')).toBe('Bearer abc');
  });

  it('marks a change with the header the server requires', async () => {
    let header: string | null = null;
    server.use(
      post('/api/thing', ({ request: incoming }) => {
        header = incoming.headers.get('x-tj');
        return HttpResponse.json({ name: 'ok' });
      }),
    );

    await request('/api/thing', { schema, body: {} });

    expect(header).toBe('1');
  });

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [429, 'rate-limited'],
    [400, 'refused'],
    [404, 'refused'],
    [409, 'refused'],
  ])('turns status %i into "%s" and keeps the server message', async (status, kind) => {
    server.use(get('/api/thing', reply({ error: 'Because' }, status)));

    const error = await failure(request('/api/thing', { schema }));

    expect(error).toMatchObject({ kind, message: 'Because', status });
  });

  it.each([500, 502, 503])(
    'shows plain words for status %i, never the server text, which may be a stack trace',
    async (status) => {
      server.use(
        get('/api/thing', reply({ error: 'TypeError: x is undefined at db.ts:12' }, status)),
      );

      const error = await failure(request('/api/thing', { schema }));

      expect(error).toMatchObject({
        kind: 'server',
        message: 'MarginKite had a problem. Try again shortly.',
        status,
      });
    },
  );

  it.each([500, 502])(
    'keeps a plain one-line reason on status %i, such as a courier refusing',
    async (status) => {
      server.use(get('/api/thing', reply({ error: 'PostEx refused to cancel PX-1' }, status)));

      const error = await failure(request('/api/thing', { schema }));

      expect(error).toMatchObject({
        kind: 'server',
        message: 'PostEx refused to cancel PX-1',
        status,
      });
    },
  );

  it.each([
    ['several lines', 'Failed\n    at handler (server.ts:3)'],
    ['code in it', 'Unexpected token } in JSON'],
    ['a long text', 'x'.repeat(161)],
  ])('hides a 500 reason with %s', async (_case, text) => {
    server.use(get('/api/thing', reply({ error: text }, 500)));

    const error = await failure(request('/api/thing', { schema }));

    expect(error.message).toBe('MarginKite had a problem. Try again shortly.');
  });

  it('explains a failure that is not the server speaking, such as a proxy error page', async () => {
    server.use(get('/api/thing', () => new HttpResponse('<h1>Bad gateway</h1>', { status: 502 })));

    const error = await failure(request('/api/thing', { schema }));

    expect(error).toMatchObject({ kind: 'server', message: expect.stringContaining('problem') });
  });

  it.each([
    ['not JSON', () => new HttpResponse('<html>')],
    ['the wrong shape', reply({ name: 5 })],
  ])('refuses a successful reply that is %s', async (_case, resolver) => {
    server.use(get('/api/thing', resolver));

    expect(await failure(request('/api/thing', { schema }))).toMatchObject({ kind: 'bad-reply' });
  });

  it('reports a server that cannot be reached', async () => {
    server.use(get('/api/thing', () => HttpResponse.error()));

    expect(await failure(request('/api/thing', { schema }))).toMatchObject({ kind: 'network' });
  });

  it('gives up on a server that does not answer', async () => {
    server.use(
      get('/api/thing', async () => {
        await delay(200);
        return HttpResponse.json({ name: 'late' });
      }),
    );

    const error = await failure(request('/api/thing', { schema, timeoutMs: 20 }));

    expect(error).toMatchObject({ kind: 'timeout' });
  });

  // The phone's fetch answers as soon as the headers arrive, so the body can still stall or break.
  const body = (start: (controller: ReadableStreamDefaultController) => void) => () =>
    new HttpResponse(new ReadableStream({ start }));

  it.each([
    ['stalls', 'timeout', () => {}],
    ['breaks off', 'network', (c: ReadableStreamDefaultController) => c.error(new Error('reset'))],
  ])('reports a reply whose body %s as "%s"', async (_case, kind, start) => {
    server.use(get('/api/thing', body(start)));

    const error = await failure(request('/api/thing', { schema, timeoutMs: 100 }));

    expect(error).toMatchObject({ kind });
  });

  it('never repeats a change by itself', async () => {
    let calls = 0;
    server.use(
      post('/api/thing', () => {
        calls += 1;
        return HttpResponse.error();
      }),
    );

    await failure(request('/api/thing', { schema, body: {} }));

    expect(calls).toBe(1);
  });
});
