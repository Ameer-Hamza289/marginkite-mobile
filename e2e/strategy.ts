import type { Answer } from './fakeServer.ts';

/** What the server advises, with a kind of table for each of the kinds it knows. */
export const strategyReport = {
  connections: { orders: 'live', adSpend: 'live', postex: 'live', meta: 'live' },
  headline: {
    revenue: 500_000,
    orders: 200,
    spend: 84_000,
    profit: 61_000,
    profitMonth: 30_500,
    pending: 8,
    afford: 940,
    metaCpa: 700,
  },
  leaks: [
    { key: 'ads', label: 'Ad spend', amount: 84_000 },
    { key: 'returns', label: 'Returns (fees + packaging)', amount: 6_100 },
  ],
  plays: [
    {
      id: 'campaigns-pause',
      area: 'Ads',
      tone: 'bad',
      title: 'Pause the campaigns that lose money',
      summary: '1 running campaign brings orders that cost more in ads than they earn.',
      evidence: [
        { label: 'Lost on them', value: 'Rs 8,400', tone: 'bad', note: 'after product cost' },
      ],
      table: {
        kind: 'campaigns',
        rows: [
          {
            name: 'Watches, retargeting',
            status: 'ACTIVE',
            spend: 30_000,
            orders: 32,
            profit: -8_400,
            profitRoas: 0.72,
            cpa: 938,
            earns: 675,
          },
        ],
      },
      actions: [
        { text: 'Pause them in Ads Manager', href: 'https://adsmanager.facebook.com/adsmanager' },
        { text: 'Move their budget to the campaigns that earn' },
      ],
      impact: { monthly: 4_200, text: 'what they lost a month in this period' },
      confidence: 'high',
      n: 32,
    },
    {
      id: 'cities',
      area: 'Returns',
      tone: 'warn',
      title: 'Ask for an advance where parcels come back',
      summary: 'More than a third of the parcels to 1 city come back.',
      evidence: [{ text: 'Orders to Quetta lose Rs 180 each on average.', tone: 'bad' }],
      table: { kind: 'cities', rows: [{ name: 'Quetta', orders: 14, returnRate: 0.57 }] },
      actions: [{ text: 'Confirm these orders by phone first', href: '#orders' }],
      impact: null,
      confidence: 'low',
    },
  ],
  planner: {
    orders: 100,
    aov: 2_500,
    deliveryRate: 0.8,
    productCostPct: 0.4,
    adPerOrder: 420,
    feeDelivered: 250,
    returnLoss: 300,
    // The server sets this so that the planner starts at the profit a month above.
    other: -21_500,
  },
};

/** The advice for the days asked for. Null when the request is about something else. */
export function fakeStrategy(method: string, path: string): Answer | null {
  if (method !== 'GET' || path !== '/api/strategy') return null;
  return { status: 200, body: strategyReport };
}
