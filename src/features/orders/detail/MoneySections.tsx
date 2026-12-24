import type { ReactNode } from 'react';

import { FigureRow } from '@/shared/ui';

import { ItemLines } from './ItemLines';
import { paymentFigures, profitFigures } from './figures';
import type { OrderDetail } from './schemas';
import { Line, Section } from './Section';

type Props = {
  order: OrderDetail['order'];
  stage: string;
  currency: string;
  children?: ReactNode;
};

export function ItemsSection({ order, stage, currency, children }: Props) {
  return (
    <Section title="Items" icon="bag-handle-outline">
      <ItemLines lines={order.lines} currency={currency} />
      {paymentFigures(order, stage, currency).map((figure) => (
        <FigureRow key={figure.label} {...figure} />
      ))}
      {children}
    </Section>
  );
}

type ProfitProps = { economics: OrderDetail['economics']; stage: string; currency: string };

export function ProfitSection({ economics, stage, currency }: ProfitProps) {
  if (!economics) return null;
  // Without a product's cost the profit would look bigger than it is. A cancelled order used none.
  if (economics.costMissing && stage !== 'cancelled') {
    return (
      <Section title="Profit" icon="trending-up-outline">
        <Line tone="muted">Enter product costs on the web to see the profit.</Line>
      </Section>
    );
  }
  return (
    <Section title="Profit after costs" icon="trending-up-outline">
      {profitFigures(economics, currency).map((figure) => (
        <FigureRow key={figure.label} {...figure} />
      ))}
      {economics.estimated.length ? (
        <Line tone="muted">{`Estimated: ${economics.estimated.join(', ')}`}</Line>
      ) : null}
    </Section>
  );
}
