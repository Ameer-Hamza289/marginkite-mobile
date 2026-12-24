import { asSentence, check, done, type Outcome } from '../detail/actions/outcome';
import { afterBooking } from '../detail/booking/changes';
import type { Ready } from './question';
import type { Created } from './schemas';

function aboutBooking({ booking, bookError }: Created, collects: string): Outcome {
  if (booking) {
    const booked = `Created and booked with ${booking.courierName}: ${booking.tracking}. ${collects} is collected on delivery.`;
    return afterBooking({ fulfilled: false }, booking, booked);
  }
  if (bookError) {
    return check(`Created, but booking it did not work. ${asSentence(bookError)}`);
  }
  return done('Created. It waits under Ready to book.');
}

/** What became of an order that now exists. */
export function outcomeOf(
  created: Created,
  { total }: Ready,
  inWords: (amount: number) => string,
): Outcome {
  const outcome = aboutBooking(created, inWords(created.order.outstanding));
  // Shopify has the last word on the price: it may add a tax that the form knows nothing about.
  if (Math.abs(created.order.total - total) <= 1) return outcome;
  const differs = `Shopify made the total ${inWords(created.order.total)} instead of ${inWords(total)}.`;
  return check(`${outcome.text} ${differs}`);
}
