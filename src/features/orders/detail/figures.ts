import { money } from '@/shared/format';

import type { OrderDetail } from './schemas';

type Figure = { label: string; value: string };

export function paymentFigures(order: OrderDetail['order'], currency: string): Figure[] {
  const figures = [{ label: 'Order total', value: money(order.total, currency) }];
  if (order.advance) {
    figures.push({ label: 'Paid in advance', value: money(order.advance, currency) });
  }
  const due = money(Math.max(0, order.outstanding), currency);
  return [...figures, { label: 'Collect on delivery', value: due }];
}

type Economics = NonNullable<OrderDetail['economics']>;

/** The profit once the parcel has ended, both possibilities while it has not. */
export function profitFigures(economics: Economics, currency: string): Figure[] {
  const { final, profit, ifDelivered, ifReturned } = economics;
  const amounts: [string, number | null | undefined][] = final
    ? [['Profit', profit]]
    : [
        ['If delivered', ifDelivered],
        ['If returned', ifReturned],
      ];
  return amounts.flatMap(([label, value]) =>
    value === null || value === undefined ? [] : [{ label, value: money(value, currency) }],
  );
}
