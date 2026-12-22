import type { OrderDetail } from '../schemas';

/** Something a decision rests on, by the name a person knows it by. */
export type Facts = Record<string, (detail: OrderDetail) => unknown>;

/** What every change to an order rests on. */
const facts: Facts = {
  'the stage': (detail) => detail.stage,
  'the total': ({ order }) => order.total,
  'the unpaid amount': ({ order }) => order.outstanding,
  'the parcel': (detail) => detail.tracking ?? null,
  'the amount to collect': ({ codFix }) => (codFix ? `${codFix.parcel} ${codFix.due}` : null),
  'the items': ({ order }) =>
    order.lines.map(({ title, variant, qty }) => `${qty} ${title} ${variant ?? ''}`).join('\n'),
  'the customer': ({ order: { address } }) => `${address.name ?? ''}\n${address.phone ?? ''}`,
  'the address': ({ order: { address } }) =>
    [address.address1, address.address2, address.city, address.province]
      .map((part) => part ?? '')
      .join('\n'),
};

/**
 * Names what is different between the order the person saw and the order as it is now. `more` are facts
 * only this change rests on: they come from the couriers, who do not always answer.
 */
export function whatChanged(seen: OrderDetail, now: OrderDetail, more: Facts = {}): string[] {
  return Object.entries({ ...facts, ...more })
    .filter(([, read]) => read(seen) !== read(now))
    .map(([name]) => name);
}
