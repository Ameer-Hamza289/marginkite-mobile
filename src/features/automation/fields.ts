import { amountIn } from '@/shared/format';

import type { CourierRule, Settings } from './api';

const numbers = ['autoIntervalMinutes', 'lookbackDays', 'defaultWeightKg', 'codLateDays'] as const;
type NumberName = (typeof numbers)[number];

export type RuleFields = Omit<CourierRule, 'value'> & { value: string };

/** The settings as they stand in a form, where every number is what was typed. */
export type Fields = Omit<Settings, NumberName | 'codTaxPercent' | 'courierRules'> &
  Record<NumberName | 'codTaxPercent', string> & { courierRules: RuleFields[] };

export type FieldName = keyof Fields;
/** The names of the settings whose value is a text. */
export type TextName = {
  [Name in FieldName]: Fields[Name] extends string ? Name : never;
}[FieldName];
export type SwitchName = {
  [Name in FieldName]: Fields[Name] extends boolean ? Name : never;
}[FieldName];

export type Problems = Record<string, string>;

export const fieldsOf = (settings: Settings): Fields => ({
  ...settings,
  autoIntervalMinutes: String(settings.autoIntervalMinutes),
  lookbackDays: String(settings.lookbackDays),
  defaultWeightKg: String(settings.defaultWeightKg),
  codLateDays: String(settings.codLateDays),
  codTaxPercent: String(settings.codTaxPercent),
  courierRules: settings.courierRules.map((rule) => ({ ...rule, value: String(rule.value) })),
});

const isWhole = (typed: string, least: number, most: number) => {
  const number = amountIn(typed);
  return number !== undefined && Number.isInteger(number) && number >= least && number <= most;
};
const isEmail = (typed: string) => /^\S+@\S+\.\S+$/.test(typed.trim());
const isPercent = (typed: string) => (amountIn(typed) ?? Infinity) <= 20;
const isEmpty = (typed: string) => !typed.trim();

type Check = [isRight: (fields: Fields) => boolean, problem: string];

/** The server quietly puts something else in the place of what it cannot use, so it is said here. */
const checks: Partial<Record<FieldName, Check>> = {
  confirmTag: [({ confirmTag }) => !isEmpty(confirmTag), 'Enter a tag, such as confirmed'],
  autoIntervalMinutes: [
    ({ autoIntervalMinutes }) => isWhole(autoIntervalMinutes, 2, 1440),
    'Enter 2 minutes or more',
  ],
  lookbackDays: [({ lookbackDays }) => isWhole(lookbackDays, 3, 60), 'Enter 3 to 60 days'],
  defaultWeightKg: [
    ({ defaultWeightKg }) => Boolean(amountIn(defaultWeightKg)),
    'Enter a weight, such as 0.5',
  ],
  trackingUrlTemplate: [
    ({ trackingUrlTemplate: link }) =>
      /^https?:\/\/\S+$/.test(link.trim()) && link.includes('{tracking}'),
    'Enter a link that has {tracking} in it',
  ],
  postexEmail: [
    ({ postexEmail }) => isEmpty(postexEmail) || isEmail(postexEmail),
    'Enter an email address, or nothing',
  ],
  senderEmail: [
    ({ senderEmail }) => isEmpty(senderEmail) || isEmail(senderEmail),
    'Enter an email address, or nothing',
  ],
  codLateDays: [({ codLateDays }) => isWhole(codLateDays, 1, 60), 'Enter 1 to 60 days'],
  codTaxPercent: [
    ({ codTaxPercent }) => isEmpty(codTaxPercent) || isPercent(codTaxPercent),
    'Enter 0 to 20, or nothing',
  ],
};

const ruleProblem = ({ when, value }: RuleFields) => {
  if (when === 'codOver') return amountIn(value) ? undefined : 'Enter an amount, such as 15000';
  return isEmpty(value) ? 'Enter a name, such as Quetta' : undefined;
};

export const isSame = (one: unknown, other: unknown) =>
  JSON.stringify(one) === JSON.stringify(other);

const changedNames = (fields: Fields, settings: Settings) => {
  const saved = fieldsOf(settings);
  return (Object.keys(saved) as FieldName[]).filter((name) => !isSame(fields[name], saved[name]));
};

/** What is wrong with what was changed, by field. */
export function problemsOf(fields: Fields, settings: Settings): Problems {
  const changed = changedNames(fields, settings);
  const found: Problems = {};
  for (const name of changed) {
    const [isRight, problem] = checks[name] ?? [];
    if (problem && !isRight?.(fields)) found[name] = problem;
  }
  if (changed.includes('courierRules')) {
    fields.courierRules.forEach((rule, index) => {
      const problem = ruleProblem(rule);
      if (problem) found[`rule-${index}`] = problem;
    });
  }
  return found;
}

const settingOf = (fields: Fields, name: FieldName): unknown => {
  const value = fields[name];
  if ((numbers as readonly string[]).includes(name)) return amountIn(value as string);
  if (name === 'codTaxPercent') return amountIn(fields.codTaxPercent) ?? '';
  if (name === 'courierRules') {
    return fields.courierRules.map((rule) => ({
      ...rule,
      value: rule.when === 'codOver' ? amountIn(rule.value) : rule.value.trim(),
    }));
  }
  return typeof value === 'string' ? value.trim() : value;
};

/** Only what was changed, so that nothing else is set back to what this phone last read. */
export const changesOf = (fields: Fields, settings: Settings): Partial<Settings> =>
  Object.fromEntries(changedNames(fields, settings).map((name) => [name, settingOf(fields, name)]));
