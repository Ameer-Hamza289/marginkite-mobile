import { ApiError } from '@/shared/api';

import { readService } from './api';

/** Something to tell the person before they agree, looked up when they ask for a change. */
export type Warning = (token: string) => Promise<string | null>;

/** The store's settings, or null when they could not be read. An ended session is passed on. */
async function storeSettings(token: string) {
  try {
    const { autoBook, settings } = await readService(token);
    return { autoBook, messagesCustomer: Boolean(settings?.notifyCustomer) };
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'unauthorized') throw error;
    return null;
  }
}

/**
 * With auto-booking on, an order that is confirmed and has nothing holding it back is booked with a
 * courier within minutes. Says so, unless it is off.
 */
export const autoBookingWarning: Warning = async (token) => {
  const settings = await storeSettings(token);
  if (!settings) {
    return 'Could not check whether auto-booking is on. If it is, MarginKite may book a parcel with your courier within minutes. The order is then marked fulfilled and Shopify may message the customer.';
  }
  if (!settings.autoBook) return null;
  const message = settings.messagesCustomer ? ' and Shopify may message the customer' : '';
  return `Auto-booking is on, so MarginKite may book a parcel with your courier within minutes. The order is then marked fulfilled${message}.`;
};

/** Marking an order fulfilled messages the customer when the store has that on. */
export const fulfilmentWarning: Warning = async (token) => {
  const settings = await storeSettings(token);
  const fulfilled = 'The order is marked fulfilled in Shopify';
  if (!settings) return `${fulfilled}, which may message the customer.`;
  return settings.messagesCustomer ? `${fulfilled}, which messages the customer.` : `${fulfilled}.`;
};
