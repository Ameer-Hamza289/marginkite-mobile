import type { Answer } from './fakeServer.ts';

type Outcome = { parcels: number; delivered: number; onTheWay?: number; earned: number };

const resultOf = ({ parcels, delivered, onTheWay = 0, earned }: Outcome) => {
  const finished = parcels - onTheWay;
  return {
    courier: 'postex',
    parcels,
    delivered,
    returned: finished - delivered,
    onTheWay,
    finished,
    deliveryRate: delivered / finished,
    returnRate: (finished - delivered) / finished,
    avgFee: 245,
    daysToDeliver: 2.4,
    daysToPay: 6.2,
    profitPerOrder: earned,
    enough: finished >= 10,
  };
};

const cities = [
  { city: 'Lahore', ...resultOf({ parcels: 48, delivered: 40, onTheWay: 5, earned: 720 }) },
  { city: 'Karachi', ...resultOf({ parcels: 30, delivered: 21, onTheWay: 3, earned: 410 }) },
  { city: 'Quetta', ...resultOf({ parcels: 14, delivered: 6, earned: -180 }) },
  { city: 'Sialkot', ...resultOf({ parcels: 4, delivered: 4, earned: 810 }) },
];

/** What the dashboard says about parcels, on top of the figures of the store. */
export const shippingReport = {
  kpis: {
    deliveredAmt: 183_500,
    deliveredCount: 71,
    returnedCount: 17,
    deliveryRate: 71 / 88,
    returnRate: 17 / 88,
    transitAmt: 21_000,
    transitCount: 6,
    unbookedCount: 2,
    cogsPct: 0,
    cogsCoverage: 1,
    fees: 21_560,
  },
  scorecard: {
    couriers: [resultOf({ parcels: 96, delivered: 71, onTheWay: 8, earned: 495 })],
    cities,
    regions: [
      { region: 'Punjab', ...resultOf({ parcels: 52, delivered: 44, onTheWay: 5, earned: 727 }) },
      { region: 'Sindh', ...resultOf({ parcels: 30, delivered: 21, onTheWay: 3, earned: 410 }) },
      { region: 'Balochistan', ...resultOf({ parcels: 14, delivered: 6, earned: -180 }) },
    ],
    callouts: [
      {
        tone: 'bad',
        text: 'Orders to Quetta lose Rs 180 each on average, before ads, because 57% come back.',
      },
      {
        tone: 'good',
        text: 'Lahore is your best city: 93% delivered, Rs 720 per order before ads.',
      },
      { tone: 'info', text: '1 city has fewer than 10 finished parcels, so it is greyed out.' },
    ],
  },
  statuses: [
    { status: 'Delivered', group: 'delivered', count: 71, amount: 183_500 },
    { status: 'Returned', group: 'returned', count: 17, amount: 43_200 },
    { status: 'En-Route to Karachi warehouse', group: 'transit', count: 8, amount: 21_000 },
  ],
};

const scans = [
  { message: 'Picked up from the shop', at: '2026-01-12T10:05:00+05:00' },
  { message: 'Arrived in Lahore', at: '2026-01-13T08:40:00+05:00' },
];

/** The scans of a parcel. Null when the request is about something else. */
export function fakeTracking(method: string, path: string): Answer | null {
  const [, number] = path.match(/^\/api\/couriers\/track\/([\w-]+)$/) ?? [];
  if (method !== 'GET' || !number) return null;
  if (number.startsWith('0')) {
    return { status: 500, body: { error: 'PostEx: No parcel has this number' } };
  }
  const parcel = { tracking: number, status: 'En-Route', city: 'Lahore', amount: 2500 };
  return { status: 200, body: { ...parcel, courier: 'postex', history: scans } };
}
