import { draft, toBook } from './booking';

/** What the server prepares for buying a label with EasyPost. */
export const labelDraft = {
  ...draft,
  courier: 'easypost',
  courierName: 'EasyPost',
  fullAddress: true,
  rates: true,
  city: { city: 'Austin', confidence: 'exact', candidates: [] },
  payload: {
    ...draft.payload,
    customerName: 'Dana Reed',
    customerPhone: '+15125550100',
    deliveryAddress: '12 Oak Street, Unit 4',
    street1: '12 Oak Street',
    street2: 'Unit 4',
    cityName: 'Austin',
    state: 'TX',
    zip: '78701',
    country: 'US',
  },
};

export const labelOrder = {
  ...toBook,
  couriers: [{ id: 'easypost', name: 'EasyPost' }],
  draft: labelDraft as object | null,
};

const usd = { currency: 'USD' };
export const prices = {
  rates: [
    { ...usd, key: 'USPS|Ground', carrier: 'USPS', service: 'Ground', price: 7.42, days: 4 },
    { ...usd, key: 'UPS|NextDay', carrier: 'UPS', service: 'NextDay', price: 31, days: 1 },
    { ...usd, key: 'DHL|Parcel', carrier: 'DHL', service: 'Parcel', price: 40.5, days: null },
  ],
  pick: 'USPS|Ground',
  rule: 'cheapest',
};

export const boughtReply = {
  tracking: 'EP-1',
  courier: 'easypost',
  courierName: 'EasyPost',
  service: 'USPS Ground',
  fulfilled: true,
  fulfillError: null as string | null,
};
