import { money } from '@/shared/format';

import type { Change } from '../actions/changes';
import { collectedText, doneUnlessWrongCod, warningOnceFree } from '../actions/changes';
import type { Facts } from '../actions/whatChanged';
import type { OrderDetail } from '../schemas';

export type Coupon = NonNullable<OrderDetail['order']['discounts']>[number];

/** What a change to a coupon rests on, besides the facts every change does. */
const couponFacts: Facts = {
  'the coupons': ({ order }) =>
    (order.discounts ?? [])
      .map(({ name, took, removed }) => `${name} ${took} ${removed}`)
      .join('\n'),
};

/** What is left to collect once `more` is added to the order, worked out the way the server does. */
function leftToCollect({ outstanding, ...order }: OrderDetail['order'], more: number) {
  const { shopifyOutstanding, taggedAdvance, discounts } = order;
  if (typeof shopifyOutstanding !== 'number') return Math.max(0, outstanding + more);
  const removed = (discounts ?? []).filter((coupon) => coupon.removed);
  const alreadyAdded = removed.reduce((sum, { took }) => sum + (took ?? 0), 0);
  return Math.max(0, shopifyOutstanding + alreadyAdded + more - (taggedAdvance ?? 0));
}

/** What the customer pays instead, once `more` is added to the order. */
function newPrice({ order, ...detail }: OrderDetail, more: number, currency: string) {
  const total = `${money(order.total + more, currency)} instead of ${money(order.total, currency)}`;
  const left = leftToCollect(order, more);
  return `The customer pays ${total}. ${collectedText({ order, ...detail }, left, currency)}`;
}

/** Shopify lets no app take a coupon off, so only MarginKite's own figures change. */
export function removeCoupon(detail: OrderDetail, coupon: Coupon, currency: string): Change {
  const { name, total, shopifyTotal } = detail.order;
  const inShopify = `Shopify keeps showing ${money(shopifyTotal ?? total, currency)}, as only MarginKite takes the coupon off. You can put it back.`;
  return {
    question: {
      title: `Remove ${coupon.name} from ${name}?`,
      text: `${newPrice(detail, coupon.took ?? 0, currency)}\n\n${inShopify}`,
      yes: 'Remove coupon',
    },
    alwaysAsk: true,
    warning: warningOnceFree(detail),
    restsOn: couponFacts,
    send: async (api) => {
      const { outstanding, codFix } = await api.removeCoupon(coupon.name);
      const text = `${coupon.name} is off ${name}. ${money(outstanding, currency)} left to collect.`;
      return doneUnlessWrongCod(text, codFix, currency);
    },
  };
}

export const putCouponBack = (detail: OrderDetail, coupon: Coupon, currency: string): Change => ({
  question: {
    title: `Put ${coupon.name} back on ${detail.order.name}?`,
    text: newPrice(detail, -(coupon.took ?? 0), currency),
    yes: 'Put back',
  },
  alwaysAsk: true,
  restsOn: couponFacts,
  send: async (api) => {
    const { outstanding, codFix } = await api.putCouponBack(coupon.name);
    const left = `${money(outstanding, currency)} left to collect.`;
    const text = `${coupon.name} is back on ${detail.order.name}. ${left}`;
    return doneUnlessWrongCod(text, codFix, currency);
  },
});
