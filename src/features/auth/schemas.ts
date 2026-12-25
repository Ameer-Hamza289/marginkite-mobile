import { z } from 'zod';

const role = z
  .enum(['owner', 'admin', 'manager', 'staff', 'support', 'inventory'])
  // A role added on the server later must not keep anyone out. The server still refuses what it may not do.
  .catch('staff');

export const loginReply = z.object({ token: z.string().min(1) });

export const okReply = z.object({ ok: z.literal(true) });

/** What someone is invited to. */
export const inviteReply = z.object({ store: z.string(), role });

export const joinedReply = z.object({ store: z.string() });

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
  /** Until Shopify is connected the server answers with an invented store. Null without a store. */
  connections: z.object({ shopify: z.object({ connected: z.boolean() }) }).nullable(),
  // Not worth keeping anyone out of the app for.
  couriers: z.array(courier).catch([]),
});

export type Invitation = z.infer<typeof inviteReply>;
export type Me = z.infer<typeof meReply>;
