export type ApiErrorKind =
  | 'unauthorized'
  | 'forbidden'
  | 'rate-limited'
  | 'refused'
  | 'server'
  | 'network'
  | 'timeout'
  | 'bad-reply';

/** Every way a request can fail, with a message that can be shown to the person. */
export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    message: string,
    /** The server's own status, where it answered: a 404 can mean that what was asked for does not exist. */
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const fallback: Record<ApiErrorKind, string> = {
  unauthorized: 'Please log in again.',
  forbidden: 'You are not allowed to do this.',
  'rate-limited': 'Too many attempts. Wait a few minutes and try again.',
  refused: 'MarginKite could not do this.',
  server: 'MarginKite had a problem. Try again shortly.',
  network: 'Could not reach MarginKite. Check your connection.',
  timeout: 'MarginKite took too long to answer.',
  'bad-reply': 'MarginKite sent a reply this app does not understand. Update the app.',
};

export const apiError = (kind: ApiErrorKind, message?: string, status?: number) =>
  new ApiError(kind, message || fallback[kind], status);
