import type { Answer } from './fakeServer.ts';

const ok = (body: unknown): Answer => ({ status: 200, body });
type Body = Record<string, unknown>;

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

type Move = {
  kind: string;
  qty: number;
  balance: number;
  order?: string;
  note?: string;
  at: string;
};
type Supply = Body & { id: string; name: string; onHand: number; moves: Move[] };

const freshSupplies = (): Supply[] => [
  {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Mailer bag',
    onHand: 40,
    unitCost: 3.5,
    lowAt: 50,
    usePer: 'parcel',
    qtyPer: 1,
    matchSkus: '',
    backOnReturn: false,
    used30: 240,
    daysLeft: 5,
    moves: [
      { kind: 'use', qty: -1, balance: 40, order: '#1037', at: daysAgo(1) },
      { kind: 'restock', qty: 200, balance: 41, note: 'From the market', at: daysAgo(9) },
    ],
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    name: 'Gift box',
    onHand: 320,
    unitCost: 45,
    lowAt: 20,
    usePer: 'item',
    qtyPer: 1,
    matchSkus: 'PR-',
    backOnReturn: true,
    used30: 60,
    daysLeft: 160,
    moves: [{ kind: 'start', qty: 320, balance: 320, at: daysAgo(30) }],
  },
];

const listed = ({ moves: _, ...supply }: Supply) => ({
  ...supply,
  low: supply.onHand <= Number(supply.lowAt),
  value: supply.onHand * Number(supply.unitCost),
});

/** Changes the count, and notes why. */
function move(supply: Supply, kind: string, qty: number, note?: unknown) {
  supply.onHand += qty;
  const at = new Date().toISOString();
  supply.moves.unshift({ kind, qty, balance: supply.onHand, note: String(note ?? ''), at });
}

/** What the store uses up with its parcels. Null when the request is about something else. */
export function createFakeSupplies() {
  let supplies = freshSupplies();

  function add(body: Body) {
    const id = `00000000-0000-4000-8000-${String(supplies.length + 1).padStart(12, '0')}`;
    const start = { used30: 0, daysLeft: null, moves: [], onHand: 0 };
    const supply = { ...body, ...start, id, name: String(body.name) } as Supply;
    move(supply, 'start', Number(body.onHand));
    supplies.push(supply);
    return ok(listed(supply));
  }

  function change(supply: Supply, action: string | undefined, method: string, body: Body) {
    if (method === 'DELETE') {
      supplies = supplies.filter((one) => one !== supply);
      return ok({ ok: true });
    }
    if (action === 'restock') move(supply, 'restock', Number(body.qty), body.note);
    if (action === 'count') move(supply, 'count', Number(body.count) - supply.onHand, body.note);
    if (method === 'PUT') Object.assign(supply, body);
    return ok(listed(supply));
  }

  return function answer(method: string, path: string, body: Body): Answer | null {
    const [, id, action] = /^\/api\/supplies(?:\/([\w-]+))?(?:\/(\w+))?$/.exec(path) ?? [];
    if (!path.startsWith('/api/supplies')) return null;
    if (!id) return method === 'POST' ? add(body) : ok({ supplies: supplies.map(listed) });
    const supply = supplies.find((one) => one.id === id);
    if (!supply) return null;
    return method === 'GET' ? ok({ moves: supply.moves }) : change(supply, action, method, body);
  };
}
