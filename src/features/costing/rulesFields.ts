import { amountIn } from '@/shared/format';

import type { Rules } from './api';
import type { Problems } from './fields';
import { extrasOf } from './price';

export type CategoryFields = {
  /** Its own in the form, as the prefix can be typed. */
  id: string;
  prefix: string;
  label: string;
  type: string;
  packaging: string;
  shipping: string;
  extras: Record<string, string>;
};
/** The pricing rules as they are typed. */
export type RulesFields = {
  /** The last one has no limit. */
  tiers: { upTo: string; markup: string }[];
  comparePct: string;
  roundCutoff: string;
  costFields: Rules['costFields'];
  categories: CategoryFields[];
};

const texts = (amounts: Record<string, number>) =>
  Object.fromEntries(Object.entries(amounts).map(([key, amount]) => [key, String(amount)]));

export const rulesFieldsOf = (rules: Rules): RulesFields => ({
  tiers: rules.tiers.map(({ upTo, markup }) => ({
    upTo: upTo === null ? '' : String(upTo),
    markup: String(markup),
  })),
  comparePct: String(rules.comparePct),
  roundCutoff: String(rules.roundCutoff),
  costFields: rules.costFields,
  categories: rules.categories.map((category) => ({
    id: category.prefix,
    prefix: category.prefix,
    label: category.label,
    type: category.type,
    packaging: String(category.packaging),
    shipping: String(category.shipping),
    extras: texts(extrasOf(category, rules)),
  })),
});

/** An id that nothing in the form has yet, in letters and digits as the server wants for a cost. */
export const newId = () => `f${Date.now().toString(36)}`;

export const newCategory = (): CategoryFields => ({
  id: newId(),
  prefix: '',
  label: '',
  type: '',
  packaging: '',
  shipping: '',
  extras: {},
});

const isAmountOrEmpty = (typed = '') => !typed.trim() || amountIn(typed) !== undefined;
const isWithin = (typed: string, most: number) => {
  const amount = amountIn(typed);
  return amount !== undefined && amount <= most;
};

function tierProblems({ tiers }: RulesFields): [string, boolean, string][] {
  return tiers.flatMap(({ upTo, markup }, index) => {
    const lower = index ? (amountIn(tiers[index - 1]!.upTo) ?? 0) : 0;
    const isLast = index === tiers.length - 1;
    const times = amountIn(markup) ?? 0;
    return [
      [`upTo-${index}`, isLast || (amountIn(upTo) ?? 0) > lower, 'Enter more than the one above'],
      [`markup-${index}`, times >= 1 && times <= 20, 'Enter 1 to 20, such as 2.5'],
    ];
  });
}

const isPrefix = (typed: string) => /^[A-Za-z]{2,5}$/.test(typed.trim());
const prefixOf = (typed: string) => typed.trim().toUpperCase();

/** Two kinds with one prefix would share their SKUs and their choice in the cost form. */
function prefixProblem(categories: CategoryFields[], at: number): [string, boolean, string] {
  const { id, prefix } = categories[at]!;
  const name = `${id}:prefix`;
  if (!isPrefix(prefix)) return [name, false, 'Enter 2 to 5 letters, such as RNG'];
  const code = prefixOf(prefix);
  const before = categories.slice(0, at).find((one) => prefixOf(one.prefix) === code);
  return [
    name,
    !before,
    `${code} is used by ${before?.label.trim() || 'another kind'}. Enter another`,
  ];
}

/** The problems of a kind of product are named by its id, so that it can be opened. */
function categoryProblems({ categories, costFields }: RulesFields): [string, boolean, string][] {
  return categories.flatMap(({ id, label, packaging, shipping, extras }, at) => {
    const amounts = { packaging, shipping, ...extras };
    const names = ['packaging', 'shipping', ...costFields.map(({ key }) => key)];
    return [
      prefixProblem(categories, at),
      [`${id}:label`, Boolean(label.trim()), 'Enter a name, such as Rings'],
      ...names.map((name): [string, boolean, string] => [
        `${id}:${name}`,
        isAmountOrEmpty(amounts[name as keyof typeof amounts]),
        'Enter an amount, or nothing',
      ]),
    ];
  });
}

export function rulesProblemsOf(fields: RulesFields): Problems {
  const checks: [string, boolean, string][] = [
    ...tierProblems(fields),
    ['comparePct', isWithin(fields.comparePct, 300), 'Enter 0 to 300'],
    ['roundCutoff', isWithin(fields.roundCutoff, 99), 'Enter 0 to 99'],
    ...fields.costFields.map(({ key, label }): [string, boolean, string] => [
      `cost:${key}`,
      Boolean(label.trim()),
      'Enter a name, such as Gift box',
    ]),
    ...categoryProblems(fields),
  ];
  return Object.fromEntries(
    checks.filter(([, isRight]) => !isRight).map(([name, , problem]) => [name, problem]),
  );
}

const amount = (typed = '') => amountIn(typed) ?? 0;

/** What to send, once nothing is wrong. */
export const rulesOf = (fields: RulesFields): Rules => ({
  tiers: fields.tiers.map(({ upTo, markup }, index) => ({
    upTo: index === fields.tiers.length - 1 ? null : amount(upTo),
    markup: amount(markup),
  })),
  comparePct: amount(fields.comparePct),
  roundCutoff: amount(fields.roundCutoff),
  costFields: fields.costFields.map((field) => ({ ...field, label: field.label.trim() })),
  categories: fields.categories.map(({ prefix, label, type, packaging, shipping, extras }) => ({
    prefix: prefixOf(prefix),
    label: label.trim(),
    type: type.trim() || label.trim(),
    packaging: amount(packaging),
    shipping: amount(shipping),
    // A cost that was taken out is not sent any more.
    extras: Object.fromEntries(fields.costFields.map(({ key }) => [key, amount(extras[key])])),
  })),
});
