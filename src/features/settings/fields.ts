import { isKnownTimezone, money } from '@/shared/format';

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

/** Only what differs is sent, so that nothing someone else changed is set back. */
export function changesOf(
  fields: StoreFields,
  saved: StoreFields & { localeSet: boolean },
): Partial<StoreFields> {
  const now = tidy(fields);
  const names = Object.keys(now) as (keyof StoreFields)[];
  const changes: Partial<StoreFields> = Object.fromEntries(
    names.filter((name) => now[name] !== saved[name]).map((name) => [name, now[name]]),
  );
  // While both are a guess of the server's, it would guess the one that is not sent anew from the other.
  const { currency, timezone } = now;
  return !saved.localeSet && changesLocale(changes) ? { ...changes, currency, timezone } : changes;
}

export const changesLocale = ({ currency, timezone }: Partial<StoreFields>) =>
  currency !== undefined || timezone !== undefined;

/** What a new currency or time zone does to everything in the app. */
export function localeEffect(saved: StoreFields, { currency, timezone }: Partial<StoreFields>) {
  const effects = [];
  if (currency && currency !== saved.currency) {
    const [before, after] = [money(4500, saved.currency), money(4500, currency)];
    effects.push(
      `Every amount changes its currency, also in the past: ${before} becomes ${after}. Nothing is converted.`,
    );
  }
  if (timezone && timezone !== saved.timezone) {
    effects.push(`Days start and end by ${timezone} instead of ${saved.timezone}.`);
  }
  return effects.join('\n\n');
}
