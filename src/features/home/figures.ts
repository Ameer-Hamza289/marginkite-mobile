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

export function todayFigures({ connections, kpis }: Dashboard, currency: string): Figure[] {
  const { shopify, meta } = connections;
  return [
    figure('Orders', String(kpis.orders), shopify.status),
    figure('Revenue', money(kpis.revenue, currency), shopify.status),
    figure('Ad spend', money(kpis.spend, currency), meta.status),
  ];
}

export function returnRateFigure({ connections, kpis }: Dashboard): Figure {
  const rate =
    kpis.returnRate === null ? 'No finished parcels' : `${Math.round(kpis.returnRate * 100)}%`;
  return figure('Return rate', rate, connections.shopify.status, connections.postex.status);
}
