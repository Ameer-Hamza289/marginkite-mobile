import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { money, signedMoney } from '@/shared/format';
import { Button, Card, EmptyState, FigureRow, Stat, Stepper, Text } from '@/shared/ui';

import { daysOf, type Plan } from './api';
import { affordablePerOrder, inputs, levers, profitOf, stepped } from './plan';
import { StrategyPage } from './StrategyPage';

type Props = { own: Plan; currency: string };

const withSign = (amount: number, currency: string) =>
  `${amount > 0 ? '+' : ''}${signedMoney(amount, currency)}`;

function Result({ own, plan, currency }: Props & { plan: Plan }) {
  const profit = profitOf(plan);
  const difference = Math.round(profit - profitOf(own));
  const affordable = Math.max(0, affordablePerOrder(plan));
  return (
    <Card tone="ink" title="What it would come to">
      <Stat label="Profit a month" value={signedMoney(profit, currency)} large />
      <Text color="textMuted">
        {difference
          ? `${withSign(difference, currency)} a month compared with now.`
          : 'This is how it is now. Change something below.'}
      </Text>
      <FigureRow label="Most an order can cost in ads" value={money(affordable, currency)} />
    </Card>
  );
}

function Levers({ own, currency }: Props) {
  const now = profitOf(own);
  return (
    <Card title="Each change on its own, a month" icon="options-outline">
      {levers.map(({ label, change }) => (
        <FigureRow
          key={label}
          label={label}
          value={withSign(profitOf({ ...own, ...change(own) }) - now, currency)}
        />
      ))}
    </Card>
  );
}

function Planner({ own, currency }: Props) {
  const [plan, setPlan] = useState(own);
  return (
    <>
      <Result own={own} plan={plan} currency={currency} />
      <Card title="Try out a change" icon="create-outline">
        {inputs.map((input) => {
          const { key, label, write } = input;
          const step = (direction: 1 | -1) =>
            setPlan((before) => ({ ...before, [key]: stepped(input, before, own, direction) }));
          return (
            <Stepper
              key={key}
              label={label}
              value={write(plan[key], currency)}
              note={plan[key] === own[key] ? undefined : `now ${write(own[key], currency)}`}
              onLess={() => step(-1)}
              onMore={() => step(1)}
            />
          );
        })}
        <Button label="Back to how it is now" variant="quiet" onPress={() => setPlan(own)} />
      </Card>
      <Levers own={own} currency={currency} />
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
  const { days } = useLocalSearchParams<{ days?: string }>();
  return (
    <StrategyPage title="Try out a change" parent="/strategy" days={daysOf(days)}>
      {({ planner }, currency) =>
        planner ? (
          <Planner own={planner} currency={currency} />
        ) : (
          <EmptyState
            title="Not enough orders yet"
            message="Come back when some orders have been delivered."
          />
        )
      }
    </StrategyPage>
  );
}
