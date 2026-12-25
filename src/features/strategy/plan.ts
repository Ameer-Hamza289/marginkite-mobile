import { money, percent, quantity } from '@/shared/format';

import type { Plan } from './api';

/** What an order can cost in ads before it loses money: the good ones have to pay for the returned ones. */
export function affordablePerOrder(plan: Plan): number {
  const { deliveryRate, aov, productCostPct, feeDelivered, returnLoss } = plan;
  const kept = aov * (1 - productCostPct) - feeDelivered;
  return deliveryRate * kept - (1 - deliveryRate) * returnLoss;
}

/** Profit a month: the same sum as the server's and the web's. */
export const profitOf = (plan: Plan): number =>
  plan.orders * (affordablePerOrder(plan) - plan.adPerOrder) + (plan.other ?? 0);

type Key = 'orders' | 'aov' | 'deliveryRate' | 'adPerOrder' | 'productCostPct';
export type Input = {
  key: Key;
  label: string;
  write: (value: number, currency: string) => string;
  /** How much one press changes, given how it is now. */
  step: (own: Plan) => number;
  most?: number;
};

/** A twentieth, but at least one. */
const twentieth = (amount: number) => Math.max(1, Math.round(amount / 20));
const onePoint = () => 0.01;

export const inputs: Input[] = [
  {
    key: 'orders',
    label: 'Orders a month',
    write: quantity,
    step: ({ orders }) => twentieth(orders),
  },
  { key: 'aov', label: 'Average order', write: money, step: ({ aov }) => twentieth(aov) },
  {
    key: 'deliveryRate',
    label: 'Parcels delivered',
    write: percent,
    step: onePoint,
    most: 1,
  },
  {
    key: 'adPerOrder',
    label: 'Ad cost per order',
    write: money,
    // Without ads now, what an order can cost says how large a step makes sense.
    step: (own) => twentieth(own.adPerOrder || affordablePerOrder(own)),
  },
  {
    key: 'productCostPct',
    label: 'Product cost, of the price',
    write: percent,
    step: onePoint,
    most: 0.9,
  },
];

/** How many presses up, or down when below zero, from how it is now. */
export type Presses = Partial<Record<Key, number>>;

function valueAfter({ key, step, most = Infinity }: Input, own: Plan, presses: number): number {
  const now = own[key];
  if (!presses) return now;
  // A store that is already above the usual limit stays where it is.
  return Math.min(Math.max(most, now), Math.max(0, now + presses * step(own)));
}

/** The plan that the presses lead to. It moves along when the store's own figures are read anew. */
export const planAfter = (own: Plan, presses: Presses): Plan => ({
  ...own,
  ...Object.fromEntries(
    inputs.map((input) => [input.key, valueAfter(input, own, presses[input.key] ?? 0)]),
  ),
});

/** One press more, unless that is further than possible. */
export function pressed(input: Input, own: Plan, presses: Presses, direction: 1 | -1): Presses {
  const before = presses[input.key] ?? 0;
  const next = before + direction;
  const moves = valueAfter(input, own, next) !== valueAfter(input, own, before);
  return moves ? { ...presses, [input.key]: next } : presses;
}

/** Single changes worth comparing, each as the plan it leads to. */
export const levers: {
  label: string;
  change: (own: Plan) => Partial<Plan>;
  /** Says nothing for a store without ad costs. */
  isAboutAds?: boolean;
}[] = [
  { label: 'Average order 10% higher', change: ({ aov }) => ({ aov: aov * 1.1 }) },
  {
    label: '10 points fewer returns',
    change: ({ deliveryRate }) => ({ deliveryRate: Math.min(1, deliveryRate + 0.1) }),
  },
  {
    label: 'Ad cost per order 20% lower',
    change: ({ adPerOrder }) => ({ adPerOrder: adPerOrder * 0.8 }),
    isAboutAds: true,
  },
  {
    label: 'Product cost 10% lower',
    change: ({ productCostPct }) => ({ productCostPct: productCostPct * 0.9 }),
  },
  // The ad budget grows with the orders, which "same ad cost" alone would hide.
  {
    label: '20% more orders at the same ad cost per order',
    change: ({ orders }) => ({ orders: orders * 1.2 }),
  },
];
