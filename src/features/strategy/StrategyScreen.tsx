import { useRouter } from 'expo-router';
import { useState } from 'react';

import { DaysChips } from '@/features/business';
import { fullDay, money, signedMoney } from '@/shared/format';
import { Button, Card, DetailRow, ErrorText, FigureRow, Stat, Text } from '@/shared/ui';

import { daysOf, type Strategy, strategyDays } from './api';
import { knowsAds } from './problem';
import { StrategyPage } from './StrategyPage';

type CardProps = { strategy: Strategy; currency: string; days: number };

function Headline({ strategy, currency, days }: CardProps) {
  const { profit, profitMonth, revenue, spend, afford, metaCpa, pending } = strategy.headline;
  const hasAds = knowsAds(strategy);
  return (
    <Card tone="ink" title={`Last ${days} days`}>
      {profit === null ? null : (
        <Stat
          label={hasAds ? 'Profit' : 'Profit before ads'}
          value={signedMoney(profit, currency)}
          large
        />
      )}
      {profitMonth === null ? null : (
        <Text color="textMuted">{`About ${signedMoney(profitMonth, currency)} a month.`}</Text>
      )}
      <FigureRow label="Sales" value={money(revenue, currency)} />
      {hasAds ? <FigureRow label="Ad spend" value={money(spend, currency)} /> : null}
      {afford === null ? null : (
        <FigureRow label="An order earns, before ads" value={signedMoney(afford, currency)} />
      )}
      {hasAds && metaCpa !== null ? (
        <FigureRow label="Meta costs per order" value={money(metaCpa, currency)} />
      ) : null}
      {pending ? (
        <Text size="label" color="textMuted">
          {`Orders still on the way (${pending}) are counted at your usual delivery rate.`}
        </Text>
      ) : null}
    </Card>
  );
}

function AllAdvice({ strategy: { plays }, currency, days }: CardProps) {
  const router = useRouter();
  const open = (advice: string) =>
    router.push({ pathname: '/strategy/[advice]', params: { advice, days } });
  return (
    <Card title="What to do next" icon="bulb-outline">
      {plays.length ? null : (
        <Text color="textMuted">
          Nothing to change right now. Come back when more orders have been delivered.
        </Text>
      )}
      {plays.map(({ id, title, area, impact }) => (
        <DetailRow
          key={id}
          title={title}
          details={area}
          value={impact ? `≈ ${money(impact.monthly, currency)}` : undefined}
          note={impact ? 'a month' : undefined}
          onPress={() => open(id)}
        />
      ))}
    </Card>
  );
}

function MoneyWent({ strategy: { leaks }, currency }: CardProps) {
  if (!leaks.length) return null;
  return (
    <Card title="Where the money went" icon="wallet-outline">
      {leaks.map(({ key, label, amount }) => (
        <FigureRow key={key} label={label} value={money(amount, currency)} />
      ))}
    </Card>
  );
}

/** What to do next to earn more, from the store's own orders, parcels and ads. */
export function StrategyScreen() {
  const router = useRouter();
  const [days, setDays] = useState(daysOf());
  return (
    <StrategyPage
      title="Strategy"
      parent="/business"
      days={days}
      choice={<DaysChips choices={strategyDays} selected={days} onSelect={setDays} />}
    >
      {(strategy, currency) => {
        const cards = { strategy, currency, days };
        return (
          <>
            {strategy.countedFrom ? (
              <ErrorText
                message={`Counted from ${fullDay(strategy.countedFrom)}: Shopify shares only the last 60 days of orders.`}
              />
            ) : null}
            {knowsAds(strategy) ? null : (
              <ErrorText message="Ad spend is not known, so ads are left out of the figures." />
            )}
            <Headline {...cards} />
            <AllAdvice {...cards} />
            <MoneyWent {...cards} />
            {strategy.planner ? (
              <Button
                label="Try out a change"
                variant="secondary"
                onPress={() => router.push({ pathname: '/strategy/planner', params: { days } })}
              />
            ) : null}
          </>
        );
      }}
    </StrategyPage>
  );
}
