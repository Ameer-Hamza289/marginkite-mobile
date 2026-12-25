import { isKnownTimezone } from '@/shared/format';

import type { StoreFields } from './api';

export type Problems = Partial<Record<keyof StoreFields, string>>;

const tidy = ({ name, currency, timezone }: StoreFields): StoreFields => ({
  name: name.trim().replace(/\s+/g, ' '),
  currency: currency.trim().toUpperCase(),
  timezone: timezone.trim(),
});

export function problemsOf(fields: StoreFields): Problems {
  const { name, currency, timezone } = tidy(fields);
  const problems: Problems = {};
  if (!name) problems.name = 'Enter a name.';
  if (!/^[A-Z]{3}$/.test(currency)) problems.currency = 'Enter three letters, such as PKR.';
  if (!timezone || !isKnownTimezone(timezone)) {
    problems.timezone = 'Enter a time zone, such as Asia/Karachi.';
  }
  return problems;
}

/**
 * Only what differs is sent, so that nothing someone else changed is set back. What is not in `saved` was a
 * guess of the server, and is always sent: it would guess the currency anew from another time zone.
 */
export function changesOf(fields: StoreFields, saved: Partial<StoreFields>): Partial<StoreFields> {
  const now = tidy(fields);
  const names = Object.keys(now) as (keyof StoreFields)[];
  return Object.fromEntries(
    names.filter((name) => now[name] !== saved[name]).map((name) => [name, now[name]]),
  );
}
