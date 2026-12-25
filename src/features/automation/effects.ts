import type { Question } from '@/shared/ui';

import type { Settings } from './api';
import { isOn } from './words';

/** The couriers that can be booked with right now. */
export type Couriers = { id: string; name: string }[];

/** The server books up to this many orders in one check. */
const MOST_IN_ONE_CHECK = 25;

/** Which courier the orders go with. An empty usual courier is the first connected one. */
function courierText(
  { defaultCourier, courierChoice, courierRules }: Settings,
  couriers: Couriers,
) {
  const usual = couriers.find(({ id }) => id === defaultCourier) ?? couriers[0];
  const booked = `booked with ${usual?.name ?? 'your courier'}`;
  if (couriers.length < 2) return { booked, other: '' };
  const hasRules = courierRules.length > 0;
  const isAuto = courierChoice === 'auto';
  if (!hasRules && !isAuto) return { booked, other: '' };
  let who = 'Your courier rules or the automatic choice of courier';
  if (!isAuto) who = 'Your courier rules';
  if (!hasRules) who = 'The automatic choice of courier';
  return { booked, other: `${who} may book an order with another courier.` };
}

function bookingEffects(settings: Settings, couriers: Couriers): string[] {
  const { confirmTag, lookbackDays, riskHold } = settings;
  const { booked, other } = courierText(settings, couriers);
  const effects = [
    `Orders of the last ${lookbackDays} days that are tagged ${confirmTag}, or have any other tag that says confirmed, are ${booked} and fulfilled in Shopify, unless they have a parcel already. Orders with a problem in the address, city or phone are marked for you instead.`,
  ];
  if (other) effects.push(other);
  effects.push(
    `Up to ${MOST_IN_ONE_CHECK} orders are booked in one check. Any more wait for the next check.`,
  );
  if (!riskHold) effects.push('Orders that are likely to come back are booked too.');
  return effects;
}

/** What MarginKite does by itself with these settings, for whoever is about to have it done. */
export function effectsOf(settings: Settings, couriers: Couriers): string {
  const { autoBook, autoFulfillExternal, notifyCustomer } = settings;
  const effects = autoBook ? bookingEffects(settings, couriers) : [];
  if (autoFulfillExternal) {
    effects.push(
      "Orders booked in a courier's own app, and tagged with its name, are fulfilled in Shopify with their tracking number. Orders that were booked twice are left alone.",
    );
  }
  if (notifyCustomer && effects.length) effects.push('Customers are told by Shopify.');
  return effects.join('\n\n');
}

const isSwitchedOn = (before: Settings, after: Settings) =>
  (after.autoBook && !before.autoBook) ||
  (after.autoFulfillExternal && !before.autoFulfillExternal);

/** It was on already, and now more orders or more customers are reached. */
const reachesMore = (before: Settings, after: Settings) =>
  isOn(after) &&
  (after.lookbackDays > before.lookbackDays ||
    (after.notifyCustomer && !before.notifyCustomer) ||
    (after.autoBook &&
      (after.confirmTag !== before.confirmTag || (before.riskHold && !after.riskHold))));

/** What changes for orders, to be said before it is approved. Empty when nothing more is done than before. */
export const newEffects = (before: Settings, after: Settings, couriers: Couriers): string =>
  isSwitchedOn(before, after) || reachesMore(before, after) ? effectsOf(after, couriers) : '';

/** What a store manager can only ask for. The rest of what they save counts right away. */
const withoutRequests = (before: Settings, after: Settings): Settings => ({
  ...after,
  autoBook: before.autoBook,
  autoFulfillExternal: before.autoFulfillExternal,
  riskHold: before.riskHold,
});

function questionOfManager(before: Settings, after: Settings, couriers: Couriers): Question | null {
  const atOnce = withoutRequests(before, after);
  const asked = newEffects(atOnce, after, couriers);
  if (!asked) return questionOfAdmin(before, atOnce, couriers);
  const now = newEffects(before, atOnce, couriers);
  const request = `The owner or an admin has to approve it. From then on:\n\n${asked}`;
  return {
    title: 'Ask for this?',
    text: now ? `Part of it counts right away:\n\n${now}\n\n${request}` : request,
    yes: 'Ask',
  };
}

function questionOfAdmin(before: Settings, after: Settings, couriers: Couriers): Question | null {
  const effects = newEffects(before, after, couriers);
  if (!effects) return null;
  if (isSwitchedOn(before, after)) {
    return { title: 'Switch this on?', text: effects, yes: 'Switch on' };
  }
  return {
    title: 'Save this?',
    text: `It is switched on, so from now on:\n\n${effects}`,
    yes: 'Save',
  };
}

type Saver = { needsApproval: boolean; couriers: Couriers };

/** Null when saving does not have MarginKite do more by itself. */
export const questionBeforeSaving = (
  before: Settings,
  after: Settings,
  { needsApproval, couriers }: Saver,
): Question | null =>
  needsApproval
    ? questionOfManager(before, after, couriers)
    : questionOfAdmin(before, after, couriers);
