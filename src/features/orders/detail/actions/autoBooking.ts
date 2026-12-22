import { ApiError } from '@/shared/api';

import { readService } from './api';

/**
 * With auto-booking on, an order that is confirmed and has nothing holding it back is booked with a
 * courier within minutes. Returns what to tell the person before they let that happen, if anything.
 */
export async function autoBookingWarning(token: string): Promise<string | null> {
  try {
    const { autoBook, settings } = await readService(token);
    if (!autoBook) return null;
    const message = settings?.notifyCustomer ? ' and Shopify may message the customer' : '';
    return `Auto-booking is on, so MarginKite may book a parcel with your courier within minutes. The order is then marked fulfilled${message}.`;
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'unauthorized') throw error;
    return 'Could not check whether auto-booking is on. If it is, MarginKite may book a parcel with your courier within minutes. The order is then marked fulfilled and Shopify may message the customer.';
  }
}
