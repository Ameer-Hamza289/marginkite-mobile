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
  /** How much one press changes, given the store's own value. */
  step: (own: number) => number;
  most?: number;
};

/** A twentieth of the store's own value, but at least one. */
const twentieth = (own: number) => Math.max(1, Math.round(own / 20));
const onePoint = () => 0.01;

export const inputs: Input[] = [
  { key: 'orders', label: 'Orders a month', write: quantity, step: twentieth },
  { key: 'aov', label: 'Average order', write: money, step: twentieth },
  {
    key: 'deliveryRate',
    label: 'Parcels delivered',
    write: percent,
    step: onePoint,
    most: 1,
  },
  { key: 'adPerOrder', label: 'Ad cost per order', write: money, step: twentieth },
  {
    key: 'productCostPct',
    label: 'Product cost, of the price',
    write: percent,
    step: onePoint,
    most: 0.9,
  },
];

/** The value one press up or down, within what is possible. Whole points stay whole. */
export function stepped(input: Input, plan: Plan, own: Plan, direction: 1 | -1): number {
  const next = plan[input.key] + direction * input.step(own[input.key]);
  const inRange = Math.min(input.most ?? Infinity, Math.max(0, next));
  return Math.round(inRange * 10_000) / 10_000;
}

/** Single changes worth comparing, each as the plan it leads to. */
export const levers: { label: string; change: (own: Plan) => Partial<Plan> }[] = [
  { label: 'Average order 10% higher', change: ({ aov }) => ({ aov: aov * 1.1 }) },
  {
    label: '10 points fewer returns',
    change: ({ deliveryRate }) => ({ deliveryRate: Math.min(1, deliveryRate + 0.1) }),
  },
  {
    label: 'Ad cost per order 20% lower',
    change: ({ adPerOrder }) => ({ adPerOrder: adPerOrder * 0.8 }),
  },
  {
    label: 'Product cost 10% lower',
    change: ({ productCostPct }) => ({ productCostPct: productCostPct * 0.9 }),
  },
  {
    label: '20% more orders at the same ad cost',
    change: ({ orders }) => ({ orders: orders * 1.2 }),
  },
];
