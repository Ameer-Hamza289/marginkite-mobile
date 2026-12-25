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

/** What a store manager can only ask for. The rest of what they save counts right away. */
const withoutRequests = (before: Settings, after: Settings): Settings => ({
  ...after,
  autoBook: before.autoBook,
  autoFulfillExternal: before.autoFulfillExternal,
  riskHold: before.riskHold,
});

function questionOfManager(before: Settings, after: Settings): Question | null {
  const atOnce = withoutRequests(before, after);
  const asked = newEffects(atOnce, after);
  if (!asked) return questionOfAdmin(before, atOnce);
  const now = newEffects(before, atOnce);
  const request = `The owner or an admin has to approve it. From then on:\n\n${asked}`;
  return {
    title: 'Ask for this?',
    text: now ? `Part of it counts right away:\n\n${now}\n\n${request}` : request,
    yes: 'Ask',
  };
}

function questionOfAdmin(before: Settings, after: Settings): Question | null {
  const effects = newEffects(before, after);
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

/** Null when saving does not have MarginKite do more by itself. */
export const questionBeforeSaving = (before: Settings, after: Settings, needsApproval: boolean) =>
  needsApproval ? questionOfManager(before, after) : questionOfAdmin(before, after);
