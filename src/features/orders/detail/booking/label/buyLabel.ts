import { money } from '@/shared/format';

import type { Change } from '../../actions/changes';
import { fulfilmentWarning } from '../../actions/warnings';
import type { Facts } from '../../actions/whatChanged';
import type { OrderDetail } from '../../schemas';
import { aboutTheLastTry, afterBooking, bookingFacts } from '../changes';
import type { Price, PriceRequest } from './api';

export const costOf = ({ price, currency }: Price) => money(price, currency);
export const serviceOf = ({ carrier, service }: Price) => `${carrier} ${service}`;

/** The server fills in what the order has by then, so these may not change unseen. */
const labelFacts: Facts = {
  ...bookingFacts,
  'the address for the label': ({ draft }) =>
    [draft?.payload?.state, draft?.payload?.zip, draft?.payload?.country].join('\n'),
};

/** What is collected, and in which currency, as the carrier may charge for the label in another one. */
function collectionOf(
  { invoicePayment, invoiceCurrency }: PriceRequest,
  price: Price,
  courier: string,
) {
  if (invoicePayment <= 0)
    return 'The order is already paid. Nothing is collected from the customer.';
  const amount = `${money(invoicePayment, invoiceCurrency)} (${invoiceCurrency})`;
  const asked = `${price.carrier} is asked to collect ${amount} from the customer.`;
  if (price.currency === invoiceCurrency) return asked;
  return `${asked} This label is priced in ${price.currency}: check that ${courier} collects in ${invoiceCurrency} before you buy it.`;
}

type Purchase = { courierName: string; request: PriceRequest; price: Price };

function describe(detail: OrderDetail, purchase: Purchase) {
  const { courierName, request, price } = purchase;
  const { customerName, customerPhone, street1, street2, cityName, state, zip, country } = request;
  const { bookingWeight, items } = request;
  const inOneLine = (...parts: string[]) => parts.filter(Boolean).join(', ');
  return [
    aboutTheLastTry(detail),
    detail.confirmed ? null : 'The customer has not confirmed this order yet.',
    [
      inOneLine(customerName, customerPhone),
      inOneLine(street1, street2),
      inOneLine(cityName, state, zip, country),
    ].join('\n'),
    `${serviceOf(price)} for ${costOf(price)}. ${bookingWeight} kg, ${items} ${items === 1 ? 'piece' : 'pieces'}.`,
    collectionOf(request, price, courierName),
    `This buys the label from ${courierName} and spends real money.`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

/** Buys a shipping label at a price the person has seen, for exactly the parcel it was asked for. */
export function buyLabel(detail: OrderDetail, purchase: Purchase): Change {
  const { courierName, request, price } = purchase;
  return {
    question: {
      title: `Buy a label for ${detail.order.name}?`,
      text: describe(detail, purchase),
      yes: `Pay ${costOf(price)}`,
    },
    alwaysAsk: true,
    isBooking: true,
    tellsLastBooking: Boolean(detail.unclearBooking),
    restsOn: labelFacts,
    warning: detail.fulfilled
      ? async () => 'Shopify gets the new tracking number.'
      : fulfilmentWarning,
    ifUnclear: `A label may still have been bought. Look in your ${courierName} account before you buy another one.`,
    send: async (api) => {
      const reply = await api.buyLabel({
        ...request,
        rate: price.key,
        maxPrice: price.price,
        afterUnclear: detail.unclearBooking?.at,
      });
      const bought = `Label bought: ${reply.service ?? serviceOf(price)}, ${reply.tracking}.`;
      return afterBooking(detail, reply, bought);
    },
  };
}
