import { money, shortDay } from '@/shared/format';

import type { Payout, Problem } from './api';

export const counted = (count: number, one: string) => `${count} ${count === 1 ? one : `${one}s`}`;

/** A rate such as 0.02 as "2%". */
export const percent = (rate: number) => `${Math.round(rate * 1000) / 10}%`;

const kinds = { short: 'Paid short', late: 'Not paid', part: 'Part paid' } as const;

export function aboutProblem(problem: Problem, currency: string) {
  const { kind, name, tracking, order, cod, paid, deliveredOn, days } = problem;
  const ago = days ? ` ${counted(days, 'day')} ago` : '';
  const paidOf = kind === 'late' ? '' : `${money(paid, currency)} of ${money(cod, currency)}`;
  const delivered = deliveredOn ? `Delivered${ago || ` ${shortDay(deliveredOn)}`}` : '';
  return {
    title: [order ?? tracking, name].join(' · '),
    details: [order ? tracking : '', delivered, paidOf].filter(Boolean).join(' · '),
    kind: kinds[kind],
  };
}

/** The same list in plain text, to send to the courier. */
export function listForCourier(problems: Problem[], currency: string): string {
  const line = ({ tracking, order, cod, paid, missing, deliveredOn }: Problem) => {
    const about = order ? `${tracking} (${order})` : tracking;
    const amounts = `COD ${money(cod, currency)}, paid ${money(paid, currency)}, missing ${money(missing, currency)}`;
    return `${about}: ${amounts}${deliveredOn ? `, delivered ${deliveredOn}` : ''}`;
  };
  return problems.map(line).join('\n');
}

/** Whether what reached the bank is what should have. */
export function comparison({ diff }: Payout, currency: string) {
  if (diff === null) return { text: 'Not checked', tone: undefined };
  if (Math.abs(diff) < 1) return { text: 'Matches', tone: 'good' as const };
  if (diff > 0) return { text: `${money(diff, currency)} more`, tone: 'good' as const };
  return { text: `${money(-diff, currency)} less`, tone: 'danger' as const };
}
