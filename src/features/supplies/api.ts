import { z } from 'zod';

import { mayHaveChanged } from '@/features/business';
import { request } from '@/shared/api';

const supply = z.object({
  id: z.string(),
  name: z.string(),
  onHand: z.number(),
  /** Left out for people who may not see costs, as is the value. */
  unitCost: z.number().default(0),
  /** From this many on it counts as running low. */
  lowAt: z.number(),
  usePer: z.enum(['parcel', 'item']),
  qtyPer: z.number(),
  /** The starts of the SKUs it is used for, with commas between them. Empty for every product. */
  matchSkus: z.string(),
  backOnReturn: z.boolean(),
  used30: z.number(),
  /** How long the stock lasts at the pace of the last days. Null while nothing was used. */
  daysLeft: z.number().nullable(),
  low: z.boolean(),
  value: z.number().default(0),
});
export const suppliesReply = z.object({ supplies: z.array(supply) });

const move = z.object({
  /** start, restock, count, use, unuse or return. */
  kind: z.string(),
  qty: z.number(),
  balance: z.number().nullish(),
  unitCost: z.number().nullish(),
  tracking: z.string().nullish(),
  order: z.string().nullish(),
  note: z.string().nullish(),
  at: z.string(),
});
export const movesReply = z.object({ moves: z.array(move) });

/** What the app needs of the reply to a change; the lists are read again anyway. */
export const supplyChangedReply = z.object({ id: z.string() });
export const supplyRemovedReply = z.object({ ok: z.literal(true) });

export type Supply = z.infer<typeof supply>;
export type Move = z.infer<typeof move>;
export type SupplyAndMoves = { supply: Supply | undefined; moves: Move[] };

const SUPPLIES = 'supplies';
const pathOf = (id: string) => `/api/supplies/${encodeURIComponent(id)}`;
const nameOf = (id: string) => `supply/${id}`;

/** The reads that a change to this supply makes old. */
export const aboutSupply = (id?: string) => (id ? [SUPPLIES, nameOf(id)] : [SUPPLIES]);

const readAll = (token: string) => request('/api/supplies', { schema: suppliesReply, token });

export const readSupplies = { name: SUPPLIES, load: readAll };

/** One supply with what happened to its count. The server has no reply for one alone. */
export const readSupply = (id: string) => ({
  name: nameOf(id),
  load: async (token: string): Promise<SupplyAndMoves> => {
    const { supplies } = await readAll(token);
    const found = supplies.find((one) => one.id === id);
    if (!found) return { supply: undefined, moves: [] };
    const { moves } = await request(`${pathOf(id)}/history`, { schema: movesReply, token });
    return { supply: found, moves };
  },
});

export type SupplyDetails = Pick<
  Supply,
  'name' | 'usePer' | 'qtyPer' | 'matchSkus' | 'unitCost' | 'lowAt' | 'backOnReturn'
>;
export type Restock = { qty: number; unitCost?: number; note: string };

/** The id lets the server add it once, however often the request arrives. */
const once = (requestId: string) => ({ 'Idempotency-Key': requestId });
const changed = supplyChangedReply;

export const addSupply = (
  token: string,
  body: SupplyDetails & { onHand: number },
  requestId: string,
) => request('/api/supplies', { schema: changed, token, body, headers: once(requestId) });

export const restock = (token: string, id: string, body: Restock, requestId: string) =>
  request(`${pathOf(id)}/restock`, { schema: changed, token, body, headers: once(requestId) });

export const saveSupply = (token: string, id: string, body: Partial<SupplyDetails>) =>
  request(pathOf(id), { schema: changed, method: 'PUT', token, body });

export type Count = { count: number; note: string };

/**
 * The count becomes this number. Sending it again is not harmless: a parcel booked in between would be put
 * back. So when nobody knows whether it arrived, a count that the server now has is taken as saved.
 */
export async function saveCount(token: string, id: string, body: Count, before: number) {
  try {
    return await request(`${pathOf(id)}/count`, { schema: changed, token, body });
  } catch (error) {
    // A count that was already right says nothing about whether this one arrived.
    if (body.count === before || !mayHaveChanged(error)) throw error;
    const now = await readAll(token).catch(() => undefined);
    const found = now?.supplies.find((one) => one.id === id);
    if (found?.onHand !== body.count) throw error;
    return { id };
  }
}

export const removeSupply = (token: string, id: string) =>
  request(pathOf(id), { schema: supplyRemovedReply, method: 'DELETE', token, body: {} });
