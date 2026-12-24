import type { Answer } from './fakeServer.ts';

const DAY_MS = 86_400_000;
const today = () => new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** Every day of a period, both ends included. */
function daysOf(from: string, to: string) {
  const count = (Date.parse(to) - Date.parse(from)) / DAY_MS + 1;
  return Array.from({ length: count }, (_, index) =>
    new Date(Date.parse(from) + index * DAY_MS).toISOString().slice(0, 10),
  );
}

/** The same day always sold the same, so that every period adds up. */
function ordersOn(day: string) {
  const number = Date.parse(day) / DAY_MS;
  return 5 + (number % 5) + (number % 9 > 5 ? 3 : 0);
}
const PRICE = 2_500;

const hoursOf = (day: string) =>
  Array.from({ length: 24 }, (_, hour) => {
    const orders = hour >= 10 && hour < 10 + ordersOn(day) ? 1 : 0;
    return { label: `${String(hour).padStart(2, '0')}:00`, orders, revenue: orders * PRICE };
  });

const seriesOf = (from: string, to: string) =>
  from === to
    ? hoursOf(from)
    : daysOf(from, to).map((label) => {
        const orders = ordersOn(label);
        return { label, orders, revenue: orders * PRICE };
      });

function figuresOf(from: string, to: string) {
  const orders = daysOf(from, to).reduce((total, day) => total + ordersOn(day), 0);
  const revenue = orders * PRICE;
  const spend = orders * 300;
  const returned = Math.round(orders * 0.12);
  const beforeAds = Math.round(revenue * 0.4);
  return {
    orders,
    revenue,
    aov: PRICE,
    cancelled: Math.round(orders / 20),
    delivered: orders - returned,
    returned,
    pending: 0,
    returnRate: returned / orders,
    spend,
    adsLive: true,
    couriersLive: true,
    couriersSilent: [],
    profit: beforeAds - spend,
    poas: beforeAds / spend,
  };
}

const channel = (
  key: string,
  label: string,
  share: number,
  whole: ReturnType<typeof figuresOf>,
) => {
  const paid = key === 'meta_ads';
  const revenue = Math.round(whole.revenue * share);
  const spend = paid ? whole.spend : null;
  return {
    key,
    label,
    paid,
    spendKnown: paid,
    orders: Math.round(whole.orders * share),
    revenue,
    returnRate: whole.returnRate,
    spend,
    profit: Math.round(revenue * 0.4) - (spend ?? 0),
  };
};

function periodOf(from: string, to: string) {
  const whole = figuresOf(from, to);
  const part = (share: number) => Math.round(whole.orders * share);
  return {
    from,
    to,
    ...whole,
    series: seriesOf(from, to),
    products: [
      { title: 'Pearl Watch (Gold)', qty: part(0.5), revenue: part(0.5) * PRICE },
      { title: 'Pearl Ring', qty: part(0.3), revenue: part(0.3) * PRICE },
    ],
    cities: [
      { name: 'Lahore', orders: part(0.5), returnRate: 0.08 },
      { name: 'Karachi', orders: part(0.3), returnRate: 0.21 },
    ],
    channels: [
      channel('meta_ads', 'Meta Ads', 0.6, whole),
      channel('direct', 'Direct / Unknown', 0.4, whole),
    ],
    generatedAt: new Date().toISOString(),
  };
}

/** The last months up to today, from the oldest. */
function monthsOf(count: number) {
  const now = new Date(today());
  return Array.from({ length: count }, (_, index) => {
    const monthsAgo = count - 1 - index;
    const dayOf = (month: number, day: number) =>
      new Date(Date.UTC(now.getUTCFullYear(), month, day)).toISOString().slice(0, 10);
    const from = dayOf(now.getUTCMonth() - monthsAgo, 1);
    const to = monthsAgo ? dayOf(now.getUTCMonth() - monthsAgo + 1, 0) : today();
    return { month: from.slice(0, 7), partial: !monthsAgo, from, to, ...figuresOf(from, to) };
  });
}

/** What the store sold, by period and by month. Null when the request is about something else. */
export function fakeStats(method: string, path: string, query: URLSearchParams): Answer | null {
  if (method !== 'GET') return null;
  if (path === '/api/monthly') {
    const months = monthsOf(Number(query.get('months')));
    return { status: 200, body: { months, orderHistoryFrom: null } };
  }
  if (path !== '/api/stats/period') return null;
  return { status: 200, body: periodOf(query.get('from') ?? '', query.get('to') ?? '') };
}
