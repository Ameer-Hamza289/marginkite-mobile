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

type Reply = { ok: boolean; status: number; text: string };

/** Sends the request and reads the whole reply within the time limit. */
async function exchange(path: string, options: Omit<Options<unknown>, 'schema'>): Promise<Reply> {
  const abort = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Raced as well as aborted: a body that stops arriving does not always notice the abort.
  const tooLate = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      abort.abort();
      reject(apiError('timeout'));
    }, options.timeoutMs ?? 20_000);
  });
  const answer = async () => {
    const response = await fetch(`${config.apiUrl}${path}`, {
      method: options.body === undefined ? 'GET' : 'POST',
      headers: headersFor(options),
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      // The token is the only credential: no cookie may be stored or sent.
      credentials: 'omit',
      signal: abort.signal,
    });
    return { ok: response.ok, status: response.status, text: await response.text() };
  };
  try {
    return await Promise.race([answer(), tooLate]);
  } catch {
    throw apiError(abort.signal.aborted ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
}

/** Undefined when the text is not JSON, such as a proxy's error page. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function failureOf({ status, text }: Reply) {
  const body = parseJson(text) as { error?: unknown } | null | undefined;
  const message = typeof body?.error === 'string' ? body.error : undefined;
  const kind = kindByStatus[status] ?? (status >= 500 ? 'server' : 'refused');
  return apiError(kind, message);
}

/** One call to the MarginKite server. It never retries: that is the caller's decision, for reads only. */
export async function request<T>(path: string, { schema, ...options }: Options<T>): Promise<T> {
  const reply = await exchange(path, options);
  if (!reply.ok) throw failureOf(reply);
  const parsed = schema.safeParse(parseJson(reply.text));
  if (!parsed.success) throw apiError('bad-reply');
  return parsed.data;
}
