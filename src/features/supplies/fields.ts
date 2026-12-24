import { amountIn } from '@/shared/format';

import type { Supply, SupplyDetails } from './api';

/** Everything that is typed or chosen about a supply. */
export type Fields = {
  name: string;
  onHand: string;
  usePer: Supply['usePer'];
  qtyPer: string;
  matchSkus: string;
  unitCost: string;
  lowAt: string;
  backOnReturn: boolean;
};
export type Problems = Partial<Record<keyof Fields, string>>;

/** A zero means that it was left empty. */
const written = (amount: number) => (amount ? String(amount) : '');

const empty: Fields = {
  name: '',
  onHand: '',
  usePer: 'parcel',
  qtyPer: '1',
  matchSkus: '',
  unitCost: '',
  lowAt: '',
  backOnReturn: false,
};

export const fieldsOf = (supply?: Supply): Fields =>
  supply
    ? {
        name: supply.name,
        onHand: '',
        usePer: supply.usePer,
        qtyPer: String(supply.qtyPer),
        matchSkus: supply.matchSkus,
        unitCost: written(supply.unitCost),
        lowAt: written(supply.lowAt),
        backOnReturn: supply.backOnReturn,
      }
    : empty;

const isAmount = (typed: string) => amountIn(typed) !== undefined;
const isAmountOrEmpty = (typed: string) => !typed.trim() || isAmount(typed);

/** What is wrong with what was typed. How many there are is only asked for a new supply. */
export function problemsOf(fields: Fields, isNew: boolean): Problems {
  const checks: [keyof Fields, boolean, string][] = [
    ['name', Boolean(fields.name.trim()), 'Enter a name, such as Mailer bag'],
    ['onHand', !isNew || isAmount(fields.onHand), 'Enter how many you have, such as 100'],
    ['qtyPer', Boolean(amountIn(fields.qtyPer)), 'Enter how many, such as 1'],
    ['unitCost', isAmountOrEmpty(fields.unitCost), 'Enter a price, such as 3.50, or nothing'],
    ['lowAt', isAmountOrEmpty(fields.lowAt), 'Enter a number, such as 50, or nothing'],
  ];
  return Object.fromEntries(
    checks.filter(([, isRight]) => !isRight).map(([field, , problem]) => [field, problem]),
  );
}

/** What to send, once nothing is wrong. */
export const detailsOf = (fields: Fields): SupplyDetails => ({
  name: fields.name.trim(),
  usePer: fields.usePer,
  qtyPer: amountIn(fields.qtyPer) ?? 1,
  matchSkus: fields.matchSkus.trim(),
  unitCost: amountIn(fields.unitCost) ?? 0,
  lowAt: amountIn(fields.lowAt) ?? 0,
  backOnReturn: fields.backOnReturn,
});
