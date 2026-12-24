import { money, percent, signedMoney } from '@/shared/format';
import { Card, DetailRow, ShortList } from '@/shared/ui';

import type { Channel, PeriodStats } from './api';
import { changeOf, knowsReturns } from './compare';

type Props = {
  now: PeriodStats;
  before?: PeriodStats;
  beforeName: string;
  /** Both periods are over and counted in full. */
  isComparable: boolean;
  currency: string;
};

const SHOWN_AT_FIRST = 5;

/** The server names only the best of each period, so one it leaves out before may still have sold. */
function BestProducts({ now, before, beforeName, isComparable, currency }: Props) {
  if (!now.products.length) return null;
  return (
    <Card title="Best products" icon="bag-handle-outline">
      <ShortList items={now.products} first={SHOWN_AT_FIRST}>
        {({ title, qty, revenue }) => {
          const other = before?.products.find((one) => one.title === title);
          const then = other && `${beforeName}: ${money(other.revenue, currency)}`;
          return (
            <DetailRow
              key={title}
              title={title}
              details={[`${qty} sold`, then].filter(Boolean).join(' · ')}
              value={money(revenue, currency)}
              {...(other && isComparable && changeOf(revenue, other.revenue))}
            />
          );
        }}
      </ShortList>
    </Card>
  );
}

const ordersText = (orders: number) => `${orders} ${orders === 1 ? 'order' : 'orders'}`;

function BestCities({ now, before, beforeName, isComparable }: Props) {
  if (!now.cities.length) return null;
  return (
    <Card title="Cities" icon="location-outline">
      <ShortList items={now.cities} first={SHOWN_AT_FIRST}>
        {({ name, orders, returnRate }) => {
          const other = before?.cities.find((one) => one.name === name);
          const returned =
            returnRate !== null && knowsReturns(now) ? `${percent(returnRate)} returned` : null;
          const then = other && `${beforeName}: ${other.orders}`;
          return (
            <DetailRow
              key={name}
              title={name}
              details={[returned, then].filter(Boolean).join(' · ')}
              value={ordersText(orders)}
              {...(other && isComparable && changeOf(orders, other.orders))}
            />
          );
        }}
      </ShortList>
    </Card>
  );
}

/** What a channel earned, and whether what its ads cost is taken off. */
function earned({ profit, spend, paid, spendKnown }: Channel, adsLive: boolean, currency: string) {
  const isWhole = !paid || (spendKnown && adsLive);
  const amount = spendKnown && !adsLive ? profit + (spend ?? 0) : profit;
  const words = isWhole ? 'Profit' : 'Before ads';
  return {
    note: `${words} ${signedMoney(amount, currency)}`,
    tone: amount < 0 ? ('danger' as const) : undefined,
  };
}

function Channels({ now, currency }: Props) {
  if (!now.channels.length) return null;
  return (
    <Card title="Where orders came from" icon="git-branch-outline">
      <ShortList items={now.channels} first={SHOWN_AT_FIRST}>
        {(channel) => {
          const { key, label, orders, revenue, returnRate } = channel;
          const returned =
            returnRate !== null && knowsReturns(now) ? `${percent(returnRate)} returned` : null;
          return (
            <DetailRow
              key={key}
              title={label}
              details={[ordersText(orders), returned].filter(Boolean).join(' · ')}
              value={money(revenue, currency)}
              {...earned(channel, now.adsLive, currency)}
            />
          );
        }}
      </ShortList>
    </Card>
  );
}

export function WhereFrom(props: Props) {
  return (
    <>
      <Channels {...props} />
      <BestProducts {...props} />
      <BestCities {...props} />
    </>
  );
}
