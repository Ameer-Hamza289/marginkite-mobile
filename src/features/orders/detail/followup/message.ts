import { money, whenText } from '@/shared/format';

import type { FollowUp } from '../../schemas';
import type { Contacts } from './contacts';

/** A parcel to ask the courier about. */
export type StuckParcel = {
  tracking: string;
  /** The name of its order. */
  order: string;
  city?: string | null;
  cod?: number | null;
  followUp: FollowUp;
};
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

/** What the courier is asked about one parcel. */
function requestFor({ followUp, city }: StuckParcel, timezone: string) {
  const { kind, since, idleHours } = followUp;
  const request = requests[kind] ?? noMovement;
  return request({
    since: whenText(timezone, since),
    idle: idleText(idleHours),
    city: city ?? '',
  });
}

const askedBefore = ({ followUp }: StuckParcel) =>
  followUp.sent.length ? 'We have asked about this parcel before.' : null;

function aboutOne(parcel: StuckParcel, contacts: Contacts, locale: Locale): Message {
  const { tracking, order, city, cod, followUp } = parcel;
  const { currency, timezone } = locale;
  const before = askedBefore(parcel);
  return {
    subject: `Follow-up: ${followUp.title} - Tracking ${tracking} (Order ${order})`,
    body: lines(
      'Assalam o Alaikum,',
      '',
      `This is ${contacts.store}. Please check this parcel for us:`,
      '',
      `Tracking: ${tracking}`,
      `Order: ${order}`,
      city ? `City: ${city}` : null,
      cod ? `COD: ${money(cod, currency)}` : null,
      `Latest update: ${followUp.latest} (${whenText(timezone, followUp.since)})`,
      '',
      requestFor(parcel, timezone),
      ...(before ? ['', before] : []),
      '',
      'Thank you',
      '',
      ...signature(contacts),
    ),
  };
}

/** What courier staff look a parcel up by, short, as the message about several can get long. */
function latestOf({ followUp, cod }: StuckParcel, { currency, timezone }: Locale) {
  const latest = `Latest: ${followUp.latest} (${whenText(timezone, followUp.since)})`;
  return cod ? `${latest}. COD: ${money(cod, currency)}` : latest;
}

function aboutSeveral(parcels: StuckParcel[], contacts: Contacts, locale: Locale): Message {
  const titles = [...new Set(parcels.map(({ followUp }) => followUp.title))];
  const reason = titles.length === 1 ? ` (${titles[0]})` : '';
  const items = parcels.flatMap((parcel, index) => {
    const { tracking, order, city } = parcel;
    const which = `${index + 1}. ${tracking} (order ${[order, city].filter(Boolean).join(', ')})`;
    const request = [requestFor(parcel, locale.timezone), askedBefore(parcel)]
      .filter(Boolean)
      .join(' ');
    return [which, latestOf(parcel, locale), request, ''];
  });
  return {
    subject: `Follow-up: ${parcels.length} parcels need action${reason} - ${contacts.store}`,
    body: lines(
      'Assalam o Alaikum,',
      '',
      `This is ${contacts.store}. These parcels need your attention:`,
      '',
      ...items,
      'Please update us on each one.',
      '',
      'Thank you',
      '',
      ...signature(contacts),
    ),
  };
}

/** The message to the courier, much like that of the web dashboard, for the person to change. */
export function messageTo(parcels: StuckParcel[], contacts: Contacts, locale: Locale): Message {
  const [first, ...others] = parcels;
  return first && !others.length
    ? aboutOne(first, contacts, locale)
    : aboutSeveral(parcels, contacts, locale);
}
