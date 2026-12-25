import type { Answer } from './fakeServer.ts';

const ok = (body: unknown): Answer => ({ status: 200, body });

const freshMe = (role: string) => ({
  user: { id: 'u1', email: 'sana@example.com', name: 'Sana Iqbal' },
  stores: [
    { id: 's1', name: 'Pearl House', role },
    { id: 's2', name: 'Second Shop', role: 'staff' },
  ],
  store: {
    id: 's1',
    name: 'Pearl House',
    role,
    currency: 'PKR',
    timezone: 'Asia/Karachi',
    localeSet: true,
  },
  connections: {
    shopify: { connected: true, shop: 'pearl-house.myshopify.com' },
    meta: { connected: false, adAccount: null },
  },
  couriers: [
    { id: 'postex', name: 'PostEx', connected: true, info: 'Live', caps: { loadSheet: true } },
    { id: 'tcs', name: 'TCS', connected: false, info: null, caps: {} },
  ],
});

const freshMembers = (role: string) => [
  { id: 'u1', name: 'Sana Iqbal', email: 'sana@example.com', role },
  { id: 'u2', name: 'Bilal Raza', email: 'bilal@example.com', role: 'staff' },
];

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

/** Who is logged in, their store and its team. */
export function createFakeSettings(role = 'owner') {
  const me = freshMe(role);
  let members = freshMembers(role);
  let invites: { id: string; role: string; expires_at: string }[] = [];

  function changeMember(method: string, id: string, body: Record<string, unknown>): Answer {
    if (!members.some((member) => member.id === id))
      return { status: 400, body: { error: 'Not a member of this store' } };
    members =
      method === 'DELETE'
        ? members.filter((member) => member.id !== id)
        : members.map((member) =>
            member.id === id ? { ...member, role: String(body.role) } : member,
          );
    return ok({ ok: true });
  }

  /** Null when the request is about something else. */
  return function answer(method: string, path: string, body: Record<string, unknown>) {
    if (method === 'GET' && path === '/api/me') return ok(me);
    if (method === 'GET' && path === '/api/team') return ok({ members, invites });
    if (method === 'PUT' && path === '/api/store') {
      Object.assign(me.store, body);
      return ok({ ok: true, ...me.store });
    }
    if (method === 'POST' && path === '/api/team/invites') {
      const id = `invite00000${invites.length + 1}`;
      invites = [{ id, role: String(body.role), expires_at: inDays(7) }, ...invites];
      return ok({ link: 'https://marginkite.example/login?invite=made-up' });
    }
    const [, kind, id] = path.match(/^\/api\/team\/(invites|members)\/([\w-]+)$/) ?? [];
    if (!id) return null;
    if (kind === 'members') return changeMember(method, id, body);
    invites = invites.filter((invite) => invite.id !== id);
    return ok({ ok: true });
  };
}
