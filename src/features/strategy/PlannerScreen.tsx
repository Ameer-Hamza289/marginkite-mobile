import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { money, signedMoney } from '@/shared/format';
import { Button, Card, EmptyState, FigureRow, Stat, Stepper, Text } from '@/shared/ui';

import { daysOf, type Plan } from './api';
import {
  affordablePerOrder,
  inputs,
  levers,
  planAfter,
  type Presses,
  pressed,
  profitOf,
} from './plan';
import { knowsAds } from './problem';
import { StrategyPage } from './StrategyPage';

/** `hasAds` is false when nobody knows what the ads cost. */
type Props = { own: Plan; currency: string; hasAds: boolean };

const withSign = (amount: number, currency: string) =>
  `${amount > 0 ? '+' : ''}${signedMoney(amount, currency)}`;

function Result({ own, plan, currency, hasAds }: Props & { plan: Plan }) {
  const profit = profitOf(plan);
  const difference = Math.round(profit - profitOf(own));
  const affordable = Math.max(0, affordablePerOrder(plan));
  return (
    <Card tone="ink" title="What it would come to">
      <Stat
        label={hasAds ? 'Profit a month' : 'Profit a month, before ads'}
        value={signedMoney(profit, currency)}
        large
      />
      <Text color="textMuted">
        {difference
          ? `${withSign(difference, currency)} a month compared with now.`
          : 'This is how it is now. Change something below.'}
      </Text>
      <FigureRow label="Most an order can cost in ads" value={money(affordable, currency)} />
    </Card>
  );
}

function Levers({ own, currency, hasAds }: Props) {
  const now = profitOf(own);
  const spends = hasAds && own.adPerOrder > 0;
  const shown = levers.filter(({ isAboutAds }) => spends || !isAboutAds);
  return (
    <Card title="Each change on its own, a month" icon="options-outline">
      {shown.map(({ label, change }) => (
        <FigureRow
          key={label}
          label={label}
          value={withSign(profitOf({ ...own, ...change(own) }) - now, currency)}
        />
      ))}
    </Card>
  );
}

function Planner({ own, currency, hasAds }: Props) {
  const [presses, setPresses] = useState<Presses>({});
  const plan = planAfter(own, presses);
  const shown = inputs.filter(({ key }) => hasAds || key !== 'adPerOrder');
  return (
    <>
      <Result own={own} plan={plan} currency={currency} hasAds={hasAds} />
      <Card title="Try out a change" icon="create-outline">
        {shown.map((input) => {
          const { key, label, write } = input;
          const step = (direction: 1 | -1) =>
            setPresses((before) => pressed(input, own, before, direction));
          // A press that would not move it leaves the same presses.
          const canGo = (direction: 1 | -1) => pressed(input, own, presses, direction) !== presses;
          return (
            <Stepper
              key={key}
              label={label}
              value={write(plan[key], currency)}
              note={plan[key] === own[key] ? undefined : `now ${write(own[key], currency)}`}
              onLess={() => step(-1)}
              onMore={() => step(1)}
              canLess={canGo(-1)}
              canMore={canGo(1)}
            />
          );
        })}
        <Button label="Back to how it is now" variant="quiet" onPress={() => setPresses({})} />
      </Card>
      <Levers own={own} currency={currency} hasAds={hasAds} />
      <Text size="label" color="textMuted">
        {`With courier fees of ${money(own.feeDelivered, currency)} for a delivery and ${money(own.returnLoss, currency)} lost on a return.`}
        {own.other
          ? ` Cancelled orders and discounts stay at ${signedMoney(own.other, currency)} a month.`
          : ''}
      </Text>
    </>
  );
}

/** What a change would do to the profit of an average month. Nothing is saved. */
export function PlannerScreen() {
  const router = useRouter();
  const { days } = useLocalSearchParams<{ days?: string }>();
  return (
    <StrategyPage title="Planner" parent="/strategy" days={daysOf(days)}>
      {(strategy, currency) =>
        strategy.planner ? (
          <Planner own={strategy.planner} currency={currency} hasAds={knowsAds(strategy)} />
        ) : (
          <EmptyState
            title="Not enough orders yet"
            message="Come back when some orders have been delivered."
            icon="hourglass-outline"
            action={{ label: 'Back to Strategy', onPress: () => router.dismissTo('/strategy') }}
          />
        )
      }
    </StrategyPage>
  );
}
