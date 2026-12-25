import type { z } from 'zod';

import { config } from '@/shared/config';

import { apiError, type ApiErrorKind } from './errors';

type Options<T> = {
  /** What a successful reply must look like. */
  schema: z.ZodType<T>;
  /** Given a body, the request is a change (POST); without one it is a read (GET). */
  body?: unknown;
  /** For a change that is not a POST. The server only takes one with a body. */
  method?: 'PUT' | 'PATCH' | 'DELETE';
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

type Read<Body> = (response: Response) => Promise<Body>;
type Failure = { status: number; text: string };
type Reply<Body> = { body: Body } | { failure: Failure };

/** Sends the request and reads the whole reply within the time limit. `read` is for a reply that succeeded. */
async function exchange<Body>(
  path: string,
  options: Omit<Options<unknown>, 'schema'>,
  read: Read<Body>,
): Promise<Reply<Body>> {
  const abort = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Raced as well as aborted: a body that stops arriving does not always notice the abort.
  const tooLate = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      abort.abort();
      reject(apiError('timeout'));
    }, options.timeoutMs ?? 20_000);
  });
  const answer = async (): Promise<Reply<Body>> => {
    const response = await fetch(`${config.apiUrl}${path}`, {
      method: options.body === undefined ? 'GET' : (options.method ?? 'POST'),
      headers: headersFor(options),
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      // The token is the only credential: no cookie may be stored or sent.
      credentials: 'omit',
      signal: abort.signal,
    });
    if (response.ok) return { body: await read(response) };
    return { failure: { status: response.status, text: await response.text() } };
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

/** Short, one line and with no code in it, such as "PostEx refused to cancel PX-1". */
const readsAsSentence = (text: string) =>
  text.length <= 160 && !/[\n{}<>]|\bat \S+\(|^\w*Error\b|ECONN|stack/i.test(text);

/**
 * The server's own words for why it failed. A 5xx keeps them only when they read as a plain sentence,
 * as its text can also be a stack trace or an internal message.
 */
function refusalText({ status, text }: Failure) {
  const body = parseJson(text) as { error?: unknown } | null | undefined;
  const message = typeof body?.error === 'string' ? body.error.trim() : undefined;
  if (!message || status < 500) return message || undefined;
  return readsAsSentence(message) ? message : undefined;
}

function failureOf(failure: Failure) {
  const { status } = failure;
  const kind = kindByStatus[status] ?? (status >= 500 ? 'server' : 'refused');
  return apiError(kind, refusalText(failure), status);
}

/** One call to the MarginKite server. It never retries: that is the caller's decision, for reads only. */
export async function request<T>(path: string, { schema, ...options }: Options<T>): Promise<T> {
  const reply = await exchange(path, options, (response) => response.text());
  if ('failure' in reply) throw failureOf(reply.failure);
  const parsed = schema.safeParse(parseJson(reply.body));
  if (!parsed.success) throw apiError('bad-reply');
  return parsed.data;
}

/** A PDF says so near its start, though not always in its first letters. */
const isPdf = (content: Uint8Array) =>
  String.fromCharCode(...content.subarray(0, 1024)).includes('%PDF-');

/** Reads a PDF. An error page in its place is a bad reply, not something to hand to a printer. */
export async function requestPdf(
  path: string,
  options: { token: string; body?: unknown; timeoutMs?: number },
) {
  const reply = await exchange(path, options, async (response) => {
    return new Uint8Array(await response.arrayBuffer());
  });
  if ('failure' in reply) throw failureOf(reply.failure);
  if (!isPdf(reply.body)) throw apiError('bad-reply', 'This could not be read as a PDF.');
  return reply.body;
}
