import { money } from '@/shared/format';

import type { OrderDetail } from './schemas';

type Figure = { label: string; value: string };

// Once the parcel has ended there is nothing left for a rider to collect, whatever Shopify still shows.
const beforeTheDoor = new Set(['to_confirm', 'to_book', 'to_fulfill', 'in_transit']);

export const isBeforeTheDoor = (stage: string) => beforeTheDoor.has(stage);

function unpaid(outstanding: number, stage: string, currency: string): Figure[] {
  if (stage === 'cancelled') return [];
  const value = money(Math.max(0, outstanding), currency);
  if (isBeforeTheDoor(stage)) return [{ label: 'Collect on delivery', value }];
  return outstanding > 0.5 ? [{ label: 'Unpaid in Shopify', value }] : [];
}

export function paymentFigures(
  order: OrderDetail['order'],
  stage: string,
  currency: string,
): Figure[] {
  const figures = [{ label: 'Order total', value: money(order.total, currency) }];
  if (order.advance) {
    figures.push({ label: 'Paid in advance', value: money(order.advance, currency) });
  }
  return [...figures, ...unpaid(order.outstanding, stage, currency)];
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
