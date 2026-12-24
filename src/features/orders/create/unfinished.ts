import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { momentIn } from '@/shared/format';
import { inOrder, secureItem } from '@/shared/session';

import { asSentence } from '../detail/actions/outcome';

const entry = z.object({
  /** The id its request was sent with. */
  id: z.string(),
  customer: z.string(),
  /** In words, such as "Rs 2,500". */
  total: z.string(),
  at: z.number(),
  /** What went wrong, once that is known. */
  reason: z.string().optional(),
});
/** An order that was sent and got no clear answer yet, so it may exist. */
export type Unfinished = z.infer<typeof entry>;

/** Phones may refuse to save long texts. */
const MOST_KEPT = 5;

const unfinishedKey = (storeId: string) => ['unfinished-orders', storeId];
const itemOf = (storeId: string) => secureItem(`marginkite.unfinished-orders.${storeId}`);

async function read(storeId: string): Promise<Unfinished[]> {
  // A failed read is not an empty list: saving over it would lose the orders that wait there.
  const saved = await itemOf(storeId).read();
  try {
    return z.array(entry).parse(JSON.parse(saved || '[]'));
  } catch {
    return [];
  }
}

const without = (list: Unfinished[], id: string) => list.filter((one) => one.id !== id);

/** What is noted now. Kept on the phone, as it has to outlive the app being closed and a logout. */
export function unfinishedOrders(queryClient: QueryClient, storeId: string) {
  const queryKey = unfinishedKey(storeId);
  const now = () => queryClient.getQueryData<Unfinished[]>(queryKey) ?? [];

  const change = async (edit: (list: Unfinished[]) => Unfinished[]) => {
    // Shown from here on, also by a phone that cannot save it.
    queryClient.setQueryData(queryKey, edit(now()));
    const save = async () => {
      const list = edit(await read(storeId));
      const item = itemOf(storeId);
      await (list.length ? item.save(JSON.stringify(list)) : item.clear());
    };
    await inOrder(save).catch(() => {});
  };

  return {
    now,
    note: (one: Unfinished) => change((list) => [...without(list, one.id), one].slice(-MOST_KEPT)),
    forget: (id: string) => change((list) => without(list, id)),
  };
}

export function useUnfinished(storeId: string): Unfinished[] {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: unfinishedKey(storeId),
    queryFn: () => read(storeId).catch(() => unfinishedOrders(queryClient, storeId).now()),
    staleTime: Infinity,
    gcTime: Infinity,
  });
  return data ?? [];
}

/** What the person has to know about it before anything is sent again. */
export function aboutUnfinished({ customer, total, at, reason }: Unfinished, timezone: string) {
  const sent = momentIn(timezone, new Date(at), new Date());
  return [
    reason && asSentence(reason),
    `The order for ${customer} (${total}, sent ${sent}) may exist all the same, with a parcel booked.`,
    'Look for it under Orders before you try again.',
  ]
    .filter(Boolean)
    .join(' ');
}
