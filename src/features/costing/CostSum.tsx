import { exactMoney, money, percent, signedMoney } from '@/shared/format';
import { Card, FigureRow, Stat, Text } from '@/shared/ui';

import type { Rules } from './api';
import { type Costs, priceFor } from './price';

type Props = {
  /** Undefined until it is typed what the product costs. */
  costs?: Costs;
  rules: Rules;
  currency: string;
  /** What it sells for now, if it does. */
  price?: number | null;
  /** The price that saving would send to Shopify, typed or suggested. */
  newPrice?: number;
};

/** What a price leaves after the costs, before ads. */
function Margin({ price, total, currency, label }: MarginProps) {
  if (!price) return null;
  const left = price - total;
  return (
    <FigureRow
      label={label}
      value={`${signedMoney(left, currency)} · ${left < 0 ? 'loss' : percent(left / price)}`}
    />
  );
}
type MarginProps = { price: number; total: number; currency: string; label: string };

/** The total cost and the price that the store's rules ask for, while the costs are typed. */
export function CostSum({ costs, rules, currency, price, newPrice }: Props) {
  if (!costs) {
    return (
      <Card tone="ink">
        <Text color="textMuted">Enter what you pay for it to see the price it needs.</Text>
      </Card>
    );
  }
  const { total, markup, price: suggested, compareAt } = priceFor(costs, rules);
  return (
    <Card tone="ink">
      <Stat label="Suggested price" value={money(suggested, currency)} large />
      <FigureRow
        label="Total cost"
        value={`${exactMoney(total, currency)} × ${markup}`}
        note={costs.markup ? 'With the markup of this product' : 'With the markup of your rules'}
      />
      {compareAt ? (
        <FigureRow label="Price before the sale" value={money(compareAt, currency)} />
      ) : null}
      <Margin
        label={
          newPrice ? `Leaves at ${money(newPrice, currency)}, before ads` : 'Leaves, before ads'
        }
        price={newPrice ?? suggested}
        total={total}
        currency={currency}
      />
      {price ? (
        <Margin
          label={`At ${money(price, currency)}, as now`}
          price={price}
          total={total}
          currency={currency}
        />
      ) : null}
    </Card>
  );
}
