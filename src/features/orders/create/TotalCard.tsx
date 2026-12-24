import { Card, FigureRow } from '@/shared/ui';

import type { Totals } from './totals';

type Props = {
  totals: Totals;
  /** What the customer paid ahead. */
  paid: number;
  inWords: (amount: number) => string;
};

export function TotalCard({ totals, paid, inWords }: Props) {
  const { items, discount, shipping, total } = totals;
  return (
    <Card title="Total">
      <FigureRow label="Products" value={inWords(items)} />
      {shipping ? <FigureRow label="Shipping" value={inWords(shipping)} /> : null}
      {discount ? <FigureRow label="Discount" value={`−${inWords(discount)}`} /> : null}
      <FigureRow label="Total" value={inWords(total)} />
      {paid ? <FigureRow label="Paid in advance" value={`−${inWords(paid)}`} /> : null}
      <FigureRow label="Collect on delivery" value={inWords(Math.max(0, total - paid))} large />
    </Card>
  );
}
