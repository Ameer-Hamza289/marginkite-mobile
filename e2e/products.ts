import type { Answer } from './fakeServer.ts';

const ok = (body: unknown): Answer => ({ status: 200, body });

type Variant = {
  id: string;
  title: string;
  price: number;
  compareAtPrice: number | null;
  sku: string;
  stock: number;
  inventoryItemId: string;
};
type Product = { numericId: string; title: string; status: string; variants: Variant[] };

const variant = (id: string, title: string, sku: string, price: number, stock: number) => ({
  id: `gid://shopify/ProductVariant/${id}`,
  title,
  price,
  compareAtPrice: null,
  sku,
  stock,
  inventoryItemId: `gid://shopify/InventoryItem/${id}`,
});

const freshProducts = (): Product[] => [
  {
    numericId: '7001',
    title: 'Pearl Ring',
    status: 'ACTIVE',
    variants: [
      variant('7101', 'Gold', 'PR-GOLD', 2500, 9),
      variant('7102', 'Silver', 'PR-SILVER', 2200, 4),
    ],
  },
  {
    numericId: '7002',
    title: 'Leather Strap',
    status: 'ACTIVE',
    variants: [variant('7201', 'Default Title', 'LS-1', 1200, 2)],
  },
  {
    numericId: '7003',
    title: 'Rose Bracelet',
    status: 'DRAFT',
    variants: [variant('7301', 'Default Title', 'RB-1', 2700, 0)],
  },
];

const totalOf = ({ variants }: Product) => variants.reduce((total, { stock }) => total + stock, 0);

const listed = (product: Product) => ({
  ...product,
  totalInventory: totalOf(product),
  tracksInventory: true,
  image: null,
});

const opened = (product: Product) => ({
  ...product,
  adminUrl: `https://pearl.example.com/admin/products/${product.numericId}`,
  media: [],
  tracked: true,
  continueSelling: false,
  tooManyVariants: false,
});

type Body = Record<string, unknown>;

function change(product: Product, body: Body) {
  if (body.status) product.status = String(body.status);
  for (const one of product.variants) {
    if (body.variantId === one.id) {
      one.price = Number(body.price);
      one.compareAtPrice = body.compareAtPrice as number | null;
    }
    if (body.inventoryItemId === one.inventoryItemId) one.stock = Number(body.stock);
  }
}

type Added = {
  title: string;
  status: string;
  variants: { values: string[]; price: number; sku: string; stock: number | null }[];
};

const nextId = 7004;

const added = ({ title, status, variants }: Added): Product => ({
  numericId: String(nextId),
  title,
  status,
  variants: variants.map(({ values, sku, price, stock }, index) =>
    variant(`74${index}`, values.join(' / ') || 'Default Title', sku, price, stock ?? 0),
  ),
});

/** What the store sells. Null when the request is about something else. */
export function createFakeProducts() {
  const products = freshProducts();

  return function answer(method: string, path: string, body: Body): Answer | null {
    if (method === 'GET' && path === '/api/products') return ok(products.map(listed));
    if (method === 'POST' && path === '/api/products/full') {
      const product = added(body as Added);
      products.unshift(product);
      return ok({ id: `gid://shopify/Product/${nextId}`, title: product.title });
    }
    const product = products.find(({ numericId }) => path === `/api/products/${numericId}`);
    if (!product) return null;
    if (method === 'PATCH') {
      change(product, body);
      return ok({ ok: true });
    }
    return method === 'GET' ? ok(opened(product)) : null;
  };
}
