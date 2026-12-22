import type { z } from 'zod';

import { config } from '@/shared/config';

import { apiError, type ApiErrorKind } from './errors';

type Options<T> = {
  /** What a successful reply must look like. */
  schema: z.ZodType<T>;
  /** Given a body, the request is a change (POST); without one it is a read (GET). */
  body?: unknown;
  token?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
};

const kindByStatus: Record<number, ApiErrorKind> = {
  401: 'unauthorized',
  403: 'forbidden',
  429: 'rate-limited',
};

function headersFor({ body, token, headers }: Omit<Options<unknown>, 'schema'>) {
  return {
    ...(body === undefined ? {} : { 'Content-Type': 'application/json', 'x-tj': '1' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  };
}

async function send(path: string, options: Omit<Options<unknown>, 'schema'>): Promise<Response> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), options.timeoutMs ?? 20_000);
  try {
    return await fetch(`${config.apiUrl}${path}`, {
      method: options.body === undefined ? 'GET' : 'POST',
      headers: headersFor(options),
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      // The token is the only credential: no cookie may be stored or sent.
      credentials: 'omit',
      signal: abort.signal,
    });
  } catch {
    throw apiError(abort.signal.aborted ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
}

async function failureOf(response: Response) {
  const body = (await response.json().catch(() => null)) as { error?: unknown } | null;
  const message = typeof body?.error === 'string' ? body.error : undefined;
  const kind = kindByStatus[response.status] ?? (response.status >= 500 ? 'server' : 'refused');
  return apiError(kind, message);
}

/** One call to the MarginKite server. It never retries: that is the caller's decision, for reads only. */
export async function request<T>(path: string, { schema, ...options }: Options<T>): Promise<T> {
  const response = await send(path, options);
  if (!response.ok) throw await failureOf(response);
  const body: unknown = await response.json().catch(() => undefined);
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw apiError('bad-reply');
  return parsed.data;
}
