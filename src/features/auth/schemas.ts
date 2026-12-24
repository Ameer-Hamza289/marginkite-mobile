import { z } from 'zod';

const role = z.enum(['owner', 'admin', 'staff']);

export const loginReply = z.object({ token: z.string().min(1) });

export const okReply = z.object({ ok: z.literal(true) });

const courier = z.object({
  id: z.string(),
  name: z.string(),
  connected: z.boolean(),
  /** What the courier can do. */
  caps: z.object({ loadSheet: z.boolean().optional() }),
});

export const meReply = z.object({
  user: z.object({ id: z.string(), email: z.string(), name: z.string() }),
  stores: z.array(z.object({ id: z.string(), name: z.string(), role })),
  store: z
    .object({ id: z.string(), name: z.string(), currency: z.string(), timezone: z.string(), role })
    .nullable(),
  // Not worth keeping anyone out of the app for.
  couriers: z.array(courier).catch([]),
});

export type Me = z.infer<typeof meReply>;
