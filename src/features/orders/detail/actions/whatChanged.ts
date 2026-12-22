import type { OrderDetail } from '../schemas';

/** The facts a decision about an order rests on, by the name a person knows them by. */
const facts: Record<string, (detail: OrderDetail) => unknown> = {
  'the stage': (detail) => detail.stage,
  'the total': ({ order }) => order.total,
  'the unpaid amount': ({ order }) => order.outstanding,
  'the parcel': (detail) => detail.tracking ?? null,
  'the parcels': ({ pxAll }) =>
    (pxAll ?? []).map(({ tracking, group }) => `${tracking ?? ''} ${group ?? ''}`).join('\n'),
  'the failed delivery': ({ attempt }) =>
    attempt ? `${attempt.at ?? ''} ${attempt.canAdvise} ${attempt.advice?.at ?? ''}` : null,
  'the amount to collect': ({ codFix }) => (codFix ? `${codFix.parcel} ${codFix.due}` : null),
  'the items': ({ order }) =>
    order.lines.map(({ title, variant, qty }) => `${qty} ${title} ${variant ?? ''}`).join('\n'),
  'the customer': ({ order: { address } }) => `${address.name ?? ''}\n${address.phone ?? ''}`,
  'the address': ({ order: { address } }) =>
    [address.address1, address.address2, address.city, address.province]
      .map((part) => part ?? '')
      .join('\n'),
};

/** Names what is different between the order the person saw and the order as it is now. */
export function whatChanged(seen: OrderDetail, now: OrderDetail): string[] {
  return Object.entries(facts)
    .filter(([, read]) => read(seen) !== read(now))
    .map(([name]) => name);
}
