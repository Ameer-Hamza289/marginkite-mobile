import type { Question } from '@/shared/ui';

import type { Settings } from './api';
import { isOn } from './words';

/** What MarginKite does by itself with these settings, for whoever is about to have it done. */
export function effectsOf(settings: Settings): string {
  const { autoBook, autoFulfillExternal, riskHold, notifyCustomer } = settings;
  const { confirmTag, lookbackDays } = settings;
  const effects = [];
  if (autoBook) {
    effects.push(
      `Orders of the last ${lookbackDays} days that are tagged ${confirmTag}, or have any other tag that says confirmed, are booked with your courier and fulfilled in Shopify, unless they have a parcel already. Orders with a problem in the address, city or phone are marked for you instead.`,
    );
    if (!riskHold) effects.push('Orders that are likely to come back are booked too.');
  }
  if (autoFulfillExternal) {
    effects.push(
      "Orders booked in a courier's own app, and tagged with its name, are fulfilled in Shopify with their tracking number. Orders that were booked twice are left alone.",
    );
  }
  if (notifyCustomer && effects.length) effects.push('Their customers are told by Shopify.');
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
export const newEffects = (before: Settings, after: Settings): string =>
  isSwitchedOn(before, after) || reachesMore(before, after) ? effectsOf(after) : '';

/** Null when saving does not have MarginKite do more by itself. */
export function questionBeforeSaving(
  before: Settings,
  after: Settings,
  needsApproval: boolean,
): Question | null {
  const effects = newEffects(before, after);
  if (!effects) return null;
  const isRequest =
    needsApproval && (isSwitchedOn(before, after) || (before.riskHold && !after.riskHold));
  if (isRequest) {
    return {
      title: 'Ask for this?',
      text: `The owner or an admin has to approve it. From then on:\n\n${effects}`,
      yes: 'Ask',
    };
  }
  if (isSwitchedOn(before, after)) {
    return { title: 'Switch this on?', text: effects, yes: 'Switch on' };
  }
  return {
    title: 'Save this?',
    text: `It is switched on, so from now on:\n\n${effects}`,
    yes: 'Save',
  };
}
