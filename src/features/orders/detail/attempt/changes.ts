import { money } from '@/shared/format';

import type { Change } from '../actions/changes';
import { check, done } from '../actions/outcome';
import type { Facts } from '../actions/whatChanged';
import type { OrderDetail } from '../schemas';

/** Whether the courier takes a request to deliver again, and nobody has sent one yet. */
export const canAskAgain = ({ attempt }: OrderDetail) =>
  Boolean(attempt?.canAdvise && !attempt.advice);

export const attemptFacts: Facts = {
  'the failed delivery': ({ attempt }) =>
    attempt ? `${attempt.at ?? ''} ${attempt.canAdvise} ${attempt.advice?.at ?? ''}` : null,
};

export function askToDeliverAgain(detail: OrderDetail, note: string, currency: string): Change {
  const courier = detail.courierName || 'The courier';
  const collects = detail.px?.amount;
  const text = [
    `${courier} is asked to deliver parcel ${detail.tracking ?? ''} again.`,
    collects ? `The rider will collect ${money(collects, currency)}.` : null,
    note ? `Note: ${note}` : null,
  ];

  return {
    question: {
      title: `Deliver ${detail.order.name} again?`,
      text: text.filter(Boolean).join('\n\n'),
      yes: 'Send request',
    },
    alwaysAsk: true,
    restsOn: attemptFacts,
    send: async (api) => {
      const { tracking, warning } = await api.reattempt(note);
      const asked = `${courier} was asked to deliver ${tracking} again.`;
      return warning ? check(`${asked} ${warning}`) : done(asked);
    },
  };
}
