import type { Href } from 'expo-router';
import { z } from 'zod';

/** What the server puts with a notification, to say what it is about. */
const about = z.object({
  kind: z.enum(['orders', 'attention', 'approvals', 'answers']),
  storeId: z.string(),
  orderId: z.string().regex(/^\d+$/).optional(),
});

export type About = z.infer<typeof about>;

/** Null for one this version does not know, which then only opens the app. */
export const readAbout = (data: unknown): About | null => about.safeParse(data).data ?? null;

/** The page that shows it. `now` makes the list of orders follow each press anew. */
export function pageOf({ kind, orderId }: About, now: number): Href {
  if (kind === 'approvals' || kind === 'answers') return '/automation';
  if (kind === 'orders' && orderId) return { pathname: '/order/[id]', params: { id: orderId } };
  const stage = kind === 'attention' ? { stage: 'flagged' } : {};
  return { pathname: '/orders', params: { ...stage, task: String(now) } };
}
