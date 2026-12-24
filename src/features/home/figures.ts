import { money } from '@/shared/format';

import type { Dashboard } from './schemas';

export type Figure = { label: string; value: string };

type Status = Dashboard['connections']['shopify']['status'];

// The server answers with sample data for a source that is not connected and with zeros for one that
// failed. Neither may look like the store's own figure.
function figure(label: string, value: string, ...needs: Status[]): Figure {
  if (needs.includes('demo')) return { label, value: 'Not connected' };
  if (needs.includes('error')) return { label, value: 'Unavailable' };
  return { label, value };
}

export const ordersStatus = ({ connections }: Dashboard) =>
  (connections.orders ?? connections.shopify).status;

/** Without an exchange rate the server passes another currency's amounts through as they are. */
function adSpend({ metaAccount, kpis }: Dashboard, currency: string): string {
  const unconverted =
    metaAccount?.currency && metaAccount.currency !== currency && metaAccount.fx === 1;
  return unconverted ? 'Exchange rate not set' : money(kpis.spend, currency);
}

const revenue = (dashboard: Dashboard, currency: string) =>
  figure('Revenue', money(dashboard.kpis.revenue, currency), ordersStatus(dashboard));

const orders = (dashboard: Dashboard) =>
  figure('Orders', String(dashboard.kpis.orders), ordersStatus(dashboard));

export function todayFigures(dashboard: Dashboard, currency: string) {
  const { adSpend: ads, meta } = dashboard.connections;
  const spent = figure('Ad spend', adSpend(dashboard, currency), (ads ?? meta).status);
  return { revenue: revenue(dashboard, currency), others: [orders(dashboard), spent] };
}

function returnRateText({ connections, kpis }: Dashboard): string {
  if (connections.postex.partial?.length) return 'Incomplete';
  if (kpis.returnRate === null) return 'No finished parcels';
  return `${Math.round(kpis.returnRate * 100)}%`;
}

function returnRate(dashboard: Dashboard): Figure {
  const couriers = dashboard.connections.postex.status;
  return figure('Return rate', returnRateText(dashboard), ordersStatus(dashboard), couriers);
}

/** Named apart from today's, as both are on one screen. */
export function monthFigures(dashboard: Dashboard, currency: string): Figure[] {
  return [{ ...revenue(dashboard, currency), label: 'Total revenue' }, returnRate(dashboard)];
}
