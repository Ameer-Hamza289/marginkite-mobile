import { questions } from '@/shared/ui';

import { autoBookingWarning, fulfilmentWarning } from '../detail/actions/warnings';
import type { NewOrder } from './newOrder';
import { isShort, type Line } from './products';
import type { Totals } from './totals';

/** An order that is ready to be sent, with what the person needs to know about it. */
export type Ready = {
  order: NewOrder;
  lines: Line[];
  totals: Totals;
  /** What the courier takes from the customer. */
  collects: number;
  courierName?: string;
};
type InWords = (amount: number) => string;

/** The total, and what in it is not the price of the products. */
function aboutPrice({ order, totals }: Ready, inWords: InWords) {
  const { discount, shipping, total } = totals;
  const parts = [
    order.discount ? `${inWords(discount)} off with the code ${order.discount.code}` : null,
    shipping ? `${inWords(shipping)} for shipping` : null,
  ].filter(Boolean);
  return `Total ${inWords(total)}${parts.length ? `, with ${parts.join(' and ')}` : ''}.`;
}

function aboutPayment(ready: Ready, inWords: InWords) {
  const { order, totals, collects } = ready;
  const price = aboutPrice(ready, inWords);
  const { type, method } = order.payment;
  if (type === 'cod') return `${price} All of it is collected on delivery.`;
  const paid = `${inWords(totals.total - collects)} is recorded as paid by ${method}.`;
  return `${price} ${paid} ${inWords(collects)} is collected on delivery.`;
}

async function aboutBooking({ order, courierName }: Ready, token: string) {
  if (!courierName) {
    const later = 'It is created as confirmed and waits under Ready to book.';
    return [later, await autoBookingWarning(token)].filter(Boolean).join(' ');
  }
  const booked = `A parcel is booked with ${courierName} to ${order.cityName}.`;
  return `${booked} ${await fulfilmentWarning(token)}`;
}

function aboutStock(lines: Line[]) {
  const short = lines.filter(isShort).map(({ product }) => `${product.title} (${product.stock})`);
  return short.length ? `More than there is in stock: ${short.join(', ')}.` : null;
}

/** Tells everything that is about to happen, and asks whether to go on. */
export async function isAgreed(ready: Ready, unclear: string[], token: string, inWords: InWords) {
  const { order, lines, courierName } = ready;
  const { name, phone } = order.customer;
  const text = [
    unclear.length ? `First check what was sent before. ${unclear.join(' ')}` : null,
    lines.map(({ product, quantity }) => `${quantity}× ${product.title}`).join(', '),
    `For ${name}, ${phone}, ${order.address.address1}, ${order.address.city}.`,
    aboutPayment(ready, inWords),
    aboutStock(lines),
    await aboutBooking(ready, token),
    order.note ? `Note: ${order.note}` : null,
    order.notify ? `Shopify emails the confirmation to ${order.customer.email}.` : null,
  ];
  return questions.ask({
    title: 'Create this order?',
    text: text.filter(Boolean).join('\n\n'),
    yes: courierName ? 'Create and book' : 'Create order',
  });
}
