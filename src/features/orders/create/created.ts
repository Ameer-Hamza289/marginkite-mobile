import { asSentence, check, done, type Outcome } from '../detail/actions/outcome';
import { afterBooking } from '../detail/booking/changes';
import type { Ready } from './question';
import type { Created } from './schemas';

type InWords = (amount: number) => string;

function aboutBooking({ booking, bookError }: Created, courier: string, collects: string): Outcome {
  if (booking) {
    const booked = `Created and booked with ${booking.courierName}: ${booking.tracking}. ${collects} is collected on delivery.`;
    return afterBooking({ fulfilled: false }, booking, booked);
  }
  if (bookError) {
    // The server passes on refusals and lost answers alike, and after a lost one there may be a parcel.
    return check(
      `Created, but no parcel was confirmed. ${asSentence(bookError)} Look in your ${courier} account whether there is one before you book it again.`,
    );
  }
  return done('Created. It waits under Ready to book.');
}

const differ = (one: number, other: number) => Math.abs(one - other) > 1;

/** Where the amounts are not what the person agreed to. */
function otherAmounts({ order, advance }: Created, { totals, collects }: Ready, inWords: InWords) {
  // Shopify has the last word on the price: it may add a tax that the form knows nothing about.
  const total = differ(order.total, totals.total)
    ? `Shopify made the total ${inWords(order.total)} instead of ${inWords(totals.total)}.`
    : null;
  const agreed = totals.total - collects;
  const paid = differ(advance, agreed)
    ? `${inWords(advance)} is recorded as paid instead of ${inWords(agreed)}.`
    : null;
  return [total, paid].filter(Boolean).join(' ');
}

/** What became of an order that now exists. */
export function outcomeOf(created: Created, ready: Ready, inWords: InWords): Outcome {
  const collects = inWords(created.order.outstanding);
  const outcome = aboutBooking(created, ready.courierName ?? 'courier', collects);
  const others = otherAmounts(created, ready, inWords);
  return others ? check(`${outcome.text} ${others}`) : outcome;
}
