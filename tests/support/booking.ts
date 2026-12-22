import { HttpResponse } from 'msw';

import { newOrder } from './orderActions';
import { get } from './server';

/** What the server prepares for booking an order with PostEx. */
export const draft = {
  courier: 'postex',
  courierName: 'PostEx',
  fullAddress: false,
  issues: [] as string[],
  city: { city: 'Lahore', confidence: 'exact', candidates: ['Lahore'] },
  payload: {
    invoicePayment: 4500,
    customerName: 'Ayesha Khan',
    customerPhone: '03001234567',
    deliveryAddress: 'House 12, Model Town, Punjab',
    cityName: 'Lahore',
    bookingWeight: 0.5,
    items: 1,
    transactionNotes: '',
  },
  recommendation: null as object | null,
};

export const toBook = {
  ...newOrder,
  stage: 'to_book',
  confirmed: true,
  couriers: [{ id: 'postex', name: 'PostEx' }],
  pxAll: [],
  draft: draft as object | null,
};

export const booked = {
  ...toBook,
  stage: 'in_transit',
  booked: true,
  fulfilled: true,
  tracking: 'PX-1',
  px: { status: 'Booked', group: 'unbooked', amount: 4500 },
  address: null,
  draft: null,
};

/** The parcel exists, but Shopify was not told. */
export const notFulfilled = { ...booked, stage: 'to_fulfill', fulfilled: false };

export const bookReply = {
  tracking: 'PX-1',
  courier: 'postex',
  courierName: 'PostEx',
  fulfilled: true,
  fulfillError: null as string | null,
};

/** The courier's cities, searched the way the server does. */
export const cities = (courier = 'postex') =>
  get(`/api/couriers/${courier}/cities`, ({ request }) => {
    const q = (new URL(request.url).searchParams.get('q') ?? '').toLowerCase();
    const all = ['Karachi', 'Lahore', 'Lala Musa', 'Multan'];
    return HttpResponse.json(all.filter((city) => city.toLowerCase().includes(q)));
  });
