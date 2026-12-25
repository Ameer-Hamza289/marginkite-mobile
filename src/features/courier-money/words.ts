import type { Glance } from '@/features/business';
import { money, shortDay } from '@/shared/format';

import { type CourierMoney, type Payout, type Problem, readMoney } from './api';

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

/** The same list in plain text, to send to the couriers: each one's parcels under its own name. */
export function listForCourier(problems: Problem[], currency: string): string {
  const line = ({ tracking, order, cod, paid, missing, deliveredOn }: Problem) => {
    const about = order ? `${tracking} (${order})` : tracking;
    const amounts = `COD ${money(cod, currency)}, paid ${money(paid, currency)}, missing ${money(missing, currency)}`;
    return `${about}: ${amounts}${deliveredOn ? `, delivered ${shortDay(deliveredOn)}` : ''}`;
  };
  const couriers = [...new Set(problems.map(({ name }) => name))];
  const ofCourier = (courier: string) =>
    [courier, ...problems.filter(({ name }) => name === courier).map(line)].join('\n');
  return couriers.map(ofCourier).join('\n\n');
}

/** The same money check once a payout is compared with what reached the bank. */
export function withReceived(all: CourierMoney, payout: Payout, received: number | null) {
  const isThis = ({ courier, date }: Payout) => courier === payout.courier && date === payout.date;
  const compared = (one: Payout) => ({
    ...one,
    received,
    diff: received === null ? null : received - one.expected,
  });
  return { ...all, payouts: all.payouts.map((one) => (isThis(one) ? compared(one) : one)) };
}

/** Whether what reached the bank is what should have. */
export function comparison({ diff }: Payout, currency: string) {
  if (diff === null) return { text: 'Not checked', tone: undefined };
  if (Math.abs(diff) < 1) return { text: 'Matches', tone: 'good' as const };
  if (diff > 0) return { text: `${money(diff, currency)} more`, tone: 'good' as const };
  return { text: `${money(-diff, currency)} less`, tone: 'danger' as const };
}

/** What is asked before a payout's amount is left unsaved, or while it is being saved. */
export const leaving = {
  discard: {
    title: 'Discard the amount you typed?',
    text: 'It has not been saved yet.',
    yes: 'Discard',
    no: 'Keep it',
    destructive: true,
  },
  leaveIt: {
    title: 'Leave while it is being saved?',
    text: 'It goes on without this page. The list of payouts then shows whether it was saved.',
    yes: 'Leave',
    no: 'Stay',
  },
};

/** On the way to the page: the cash that couriers still have to pay out. */
export const courierMoneyGlance: Glance<CourierMoney> = {
  read: readMoney,
  status: ({ totals }, { currency }) =>
    totals.owed > 0 ? `${money(totals.owed, currency)} still with couriers` : undefined,
};
