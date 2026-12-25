import { categoryOf, priceFor } from '../src/features/costing/price.ts';

import type { Answer } from './fakeServer.ts';

const ok = (body: unknown): Answer => ({ status: 200, body });

type Body = Record<string, unknown>;
type Item = {
  sku: string;
  purchase: number;
  packaging: number;
  shipping: number;
  extras: Record<string, number>;
  markup: number | null;
  note: string;
};
type Sold = {
  numericId: string;
  title: string;
  type: string;
  sku: string | null;
  price: number;
  stock: number;
  variants: number;
  shopifyCost: number | null;
};

const kind = (prefix: string, label: string, packaging: number) => ({
  prefix,
  label,
  type: label,
  packaging,
  shipping: 245,
  extras: { card: 100 },
});

const freshRules = () => ({
  tiers: [
    { upTo: 1700 as number | null, markup: 2.5 },
    { upTo: 2700, markup: 2 },
    { upTo: null, markup: 1.8 },
  ],
  roundCutoff: 30,
  comparePct: 15,
  costFields: [{ key: 'card', label: 'Message card', lostOnReturn: true }],
  categories: [kind('RNG', 'Rings', 300), kind('BRC', 'Bracelets', 600)],
});

const freshProducts = (): Sold[] => [
  {
    numericId: '7001',
    title: 'Pearl Ring',
    type: 'Rings',
    sku: 'RNG001',
    price: 2500,
    stock: 13,
    variants: 2,
    shopifyCost: null,
  },
  {
    numericId: '7002',
    title: 'Leather Strap',
    type: 'Straps',
    sku: 'LS-1',
    price: 1200,
    stock: 2,
    variants: 1,
    shopifyCost: null,
  },
  {
    numericId: '7003',
    title: 'Rose Bracelet',
    type: 'Bracelets',
    sku: null,
    price: 2700,
    stock: 0,
    variants: 1,
    shopifyCost: null,
  },
];

const ringCost: Item = {
  sku: 'RNG001',
  purchase: 850,
  packaging: 300,
  shipping: 245,
  extras: { card: 100 },
  markup: null,
  note: '',
};

type Rules = ReturnType<typeof freshRules>;

function rowOf(product: Sold, item: Item | undefined, rules: Rules) {
  const { numericId, title, type, sku, price, stock, variants, shopifyCost } = product;
  const sum = item ? priceFor(item, rules) : null;
  const priced = () => {
    if (!sum) return sku ? 'no_cost' : 'no_sku';
    if (price < sum.total) return 'loss';
    return price < sum.price ? 'below' : 'ok';
  };
  return {
    key: sku ?? `p:${numericId}`,
    sku,
    title,
    type,
    image: null,
    state: priced(),
    inShopify: true,
    products: [{ numericId }],
    variants: Array.from({ length: variants }, (_, index) => ({ id: `${numericId}-${index}` })),
    stock,
    price,
    priceMax: price,
    compareAt: null,
    shopifyCost,
    category: categoryOf({ sku }, rules)?.prefix ?? null,
    item: item ?? null,
    calc: item && sum ? { purchase: item.purchase, ...sum } : null,
    margin: sum ? { amount: price - sum.total, pct: (price - sum.total) / price } : null,
  };
}

/** What each product costs the store. Null when the request is about something else. */
export function createFakeCosting() {
  const products = freshProducts();
  const items = new Map([[ringCost.sku, ringCost]]);
  let rules = freshRules();

  const costing = () => ({
    live: true,
    rules,
    rows: products.map((one) => rowOf(one, items.get(one.sku ?? ''), rules)),
    skus: products.flatMap(({ sku }) => (sku ? [sku] : [])),
  });

  function save(sku: string, body: Body): Answer {
    const item = { ...body, sku } as Item;
    items.set(sku, item);
    const sold = products.filter((one) => one.sku === sku || one.numericId === body.productId);
    for (const one of sold) {
      one.sku = sku;
      one.shopifyCost = priceFor(item, rules).total;
      if (body.applyPrice) one.price = Number(body.price);
    }
    return ok({ item, updatedVariants: sold.reduce((sum, one) => sum + one.variants, 0) });
  }

  function sendCosts(): Answer {
    const unsent = products.flatMap((one) => {
      const item = items.get(one.sku ?? '');
      const total = item && priceFor(item, rules).total;
      return total !== undefined && one.shopifyCost !== total ? [{ one, total }] : [];
    });
    for (const { one, total } of unsent) one.shopifyCost = total;
    return ok({ updated: unsent.length });
  }

  return function answer(method: string, path: string, body: Body): Answer | null {
    if (method === 'GET' && path === '/api/costing') return ok(costing());
    if (method === 'POST' && path === '/api/costing/sync-costs') return sendCosts();
    if (method === 'PUT' && path === '/api/costing/rules') {
      rules = body as Rules;
      return ok(rules);
    }
    const [, sku] = /^\/api\/costing\/items\/([\w.-]+)$/.exec(path) ?? [];
    if (!sku) return null;
    if (method === 'PUT') return save(sku, body);
    if (method !== 'DELETE') return null;
    items.delete(sku);
    return ok({ ok: true });
  };
}
