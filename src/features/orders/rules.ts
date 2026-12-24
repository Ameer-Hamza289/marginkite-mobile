import type { PillTone } from '@/shared/ui';

import type { OrderRow } from './schemas';

/** The tabs of the web dashboard, in its order. */
export const stages = [
  { id: 'to_confirm', label: 'To confirm' },
  { id: 'to_book', label: 'Ready to book' },
  { id: 'to_fulfill', label: 'Booked, not fulfilled' },
  { id: 'followup', label: 'Courier follow-up' },
  { id: 'in_transit', label: 'In transit' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'returned', label: 'Returned' },
  { id: 'fulfilled', label: 'Shipped other way' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'flagged', label: 'Needs attention' },
  { id: 'all', label: 'All' },
] as const;

export type Stage = (typeof stages)[number]['id'];

export const isStage = (value: unknown): value is Stage => stages.some(({ id }) => id === value);

export const stageName = (stage: string) => stages.find(({ id }) => id === stage)?.label ?? 'Open';

/** Amber waits for you, green moves or arrived, red ended without a sale. */
const tones: Partial<Record<string, PillTone>> = {
  to_confirm: 'warning',
  to_book: 'warning',
  to_fulfill: 'warning',
  in_transit: 'brand',
  delivered: 'brand',
  returned: 'danger',
  cancelled: 'danger',
};

export const stageTone = (stage: string): PillTone => tones[stage] ?? 'neutral';

type Staged = { stage: string; flags: readonly unknown[]; followup?: object | null };

export function inStage(order: Staged, stage: Stage): boolean {
  if (stage === 'all') return true;
  if (stage === 'flagged') return order.flags.length > 0;
  if (stage === 'followup') return Boolean(order.followup);
  return order.stage === stage;
}

type Searched = Pick<
  OrderRow,
  'name' | 'customer' | 'city' | 'phone' | 'items' | 'tracking' | 'px'
>;

const digits = (text: string) => text.replace(/\D/g, '');

// 0300 1234567 and +92 300 1234567 are the same phone: the leading 0 and country code differ.
function phoneMatches(phone: string, term: string): boolean {
  if (!/^[\d\s+()-]+$/.test(term)) return false;
  const typed = digits(term);
  if (typed.length < 4) return false;
  return digits(phone).includes(typed.replace(/^(0092|92|0)/, ''));
}

export function matches(order: Searched, term: string): boolean {
  const wanted = term.trim().toLowerCase();
  if (!wanted) return true;
  const { name, customer, city, items, tracking, phone, px } = order;
  const text = [name, customer, city, items, tracking, px?.status].join(' ').toLowerCase();
  return text.includes(wanted) || phoneMatches(phone ?? '', wanted);
}

const riskWarnings: Record<string, string> = { high: 'High return risk', medium: 'Return risk' };

/** What to look at before doing something with the order. */
export const warningsOf = ({ flags, risk }: Pick<OrderRow, 'flags' | 'risk'>): string[] =>
  [...flags.map(({ text }) => text), riskWarnings[risk?.level ?? '']].filter(
    (text) => text !== undefined,
  );
