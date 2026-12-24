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

/**
 * What to send of an edited supply. The rest is left out, as someone else may have changed it since. What an
 * earlier try sent is always in it: that may have been saved, also when it was put back as it was.
 */
export function changedDetails(
  before: Fields,
  now: Fields,
  sent: Partial<SupplyDetails>,
): Partial<SupplyDetails> {
  const old = detailsOf(before);
  const isChanged = ([name, value]: [string, unknown]) =>
    name in sent || value !== old[name as keyof SupplyDetails];
  return Object.fromEntries(Object.entries(detailsOf(now)).filter(isChanged));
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
