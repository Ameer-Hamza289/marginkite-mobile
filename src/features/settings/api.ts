import { z } from 'zod';

import type { StoreRead } from '@/features/business';
import { request } from '@/shared/api';

const text = z.string().nullish();
const roles = z.enum(['owner', 'admin', 'manager', 'staff', 'support', 'inventory']);

/** The parts of the account's reply that are about the store and what it is connected to. */
export const storeReply = z.object({
  user: z.object({ id: z.string() }),
  store: z.object({
    id: z.string(),
    name: z.string(),
    currency: z.string(),
    timezone: z.string(),
    /** False while the server guesses the two above. */
    localeSet: z.boolean(),
  }),
  connections: z.object({
    shopify: z.object({ connected: z.boolean(), shop: text }),
    meta: z.object({ connected: z.boolean(), adAccount: text }),
  }),
  couriers: z.array(
    z.object({ id: z.string(), name: z.string(), connected: z.boolean(), info: text }),
  ),
});

const member = z.object({ id: z.string(), name: z.string(), email: z.string(), role: roles });
const invite = z.object({ id: z.string(), role: roles, expires_at: z.string() });

export const teamReply = z.object({ members: z.array(member), invites: z.array(invite) });
export const inviteReply = z.object({ link: z.string().min(1) });
export const storeSavedReply = z.object({ name: z.string() });
export const doneReply = z.object({ ok: z.literal(true) });

export type Role = z.infer<typeof roles>;
export type Member = z.infer<typeof member>;
export type Invite = z.infer<typeof invite>;
export type StoreFields = { name: string; currency: string; timezone: string };
export type StoreSettings = z.infer<typeof storeReply> & z.infer<typeof teamReply>;

export const STORE_SETTINGS = 'store-settings';

export const readStoreSettings: StoreRead<StoreSettings> = {
  name: STORE_SETTINGS,
  load: async (token) => {
    const [about, team] = await Promise.all([
      request('/api/me', { schema: storeReply, token }),
      request('/api/team', { schema: teamReply, token }),
    ]);
    return { ...about, ...team, storeId: about.store.id };
  },
  // These are the store's own also before Shopify is connected.
  isSample: () => false,
};

/** Only what is named changes. */
export const saveStore = (token: string, changed: Partial<StoreFields>) =>
  request('/api/store', { schema: storeSavedReply, method: 'PUT', token, body: changed });

export const createInvite = (token: string, role: Role) =>
  request('/api/team/invites', { schema: inviteReply, token, body: { role } });

export const cancelInvite = (token: string, id: string) =>
  request(`/api/team/invites/${encodeURIComponent(id)}`, {
    schema: doneReply,
    method: 'DELETE',
    token,
    body: {},
  });

const memberPath = (id: string) => `/api/team/members/${encodeURIComponent(id)}`;

export const changeRole = (token: string, id: string, role: Role) =>
  request(memberPath(id), { schema: doneReply, method: 'PUT', token, body: { role } });

export const removeMember = (token: string, id: string) =>
  request(memberPath(id), { schema: doneReply, method: 'DELETE', token, body: {} });
