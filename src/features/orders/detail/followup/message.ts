import { money, whenText } from '@/shared/format';

import type { OrderDetail } from '../schemas';
import type { Contacts } from './contacts';

export type FollowUp = NonNullable<OrderDetail['followup']>;
export type Message = { subject: string; body: string };

export const idleText = (hours: number) =>
  hours >= 48 ? `${Math.round(hours / 24)} days` : `${hours} hours`;

type Facts = { since: string; idle: string; city: string };

/** What the courier is asked to do, by what the parcel is stuck on. */
const requests: Record<string, (facts: Facts) => string> = {
  reattempt: ({ since, idle }) =>
    `We asked for a re-attempt on ${since}, but nothing has happened in ${idle}. Please get it delivered and let us know the expected date.`,
  return: ({ since, idle }) =>
    `This parcel is on its way back to us, but there has been no update for ${idle} (since ${since}). Please tell us where it is and when we will receive it.`,
  review: ({ since, idle }) =>
    `It has been under review since ${since} with no update for ${idle}. Please re-attempt the delivery, or tell us what you need from our side.`,
  enroute: ({ since }) =>
    `It went out for delivery on ${since} but there is no update after that. Please confirm whether it was delivered.`,
  hub: ({ since, city }) =>
    `It has been at your ${city ? `${city} ` : ''}hub since ${since} and hasn't gone out for delivery yet. Please send it out.`,
  pickup: ({ idle }) =>
    `It was booked but hasn't been picked up in ${idle}. Please arrange the pickup.`,
};

const noMovement = ({ since, idle }: Facts) =>
  `There has been no movement for ${idle} (since ${since}). Please check and share the current status.`;

const signature = ({ store, sender, email, phone }: Contacts) => [
  'Regards,',
  sender && sender.toLowerCase() !== store.toLowerCase() ? sender : null,
  store,
  email ? `Email: ${email}` : null,
  phone ? `Contact: ${phone}` : null,
];

const lines = (...parts: (string | null)[]) => parts.filter((part) => part !== null).join('\n');

type Locale = { currency: string; timezone: string };

/** The message to the courier as the web dashboard writes it, for the person to change. */
export function messageTo(
  { order, px, tracking }: OrderDetail,
  followUp: FollowUp,
  contacts: Contacts,
  { currency, timezone }: Locale,
): Message {
  const { kind, title, since: at, idleHours, latest, sent } = followUp;
  const city = px?.city || order.address.city || '';
  const since = whenText(timezone, at);
  const request = requests[kind] ?? noMovement;

  return {
    subject: `Follow-up: ${title} - Tracking ${tracking} (Order ${order.name})`,
    body: lines(
      'Assalam o Alaikum,',
      '',
      `This is ${contacts.store}. Please check this parcel for us:`,
      '',
      `Tracking: ${tracking}`,
      `Order: ${order.name}`,
      city ? `City: ${city}` : null,
      px?.amount ? `COD: ${money(px.amount, currency)}` : null,
      `Latest update: ${latest} (${since})`,
      '',
      request({ since, idle: idleText(idleHours), city }),
      ...(sent.length ? ['', 'We have asked about this parcel before.'] : []),
      '',
      'Thank you',
      '',
      ...signature(contacts),
    ),
  };
}
