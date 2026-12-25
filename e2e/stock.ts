const variant = (title: string, sku: string, qty: number, sold30: number) => ({
  title,
  sku,
  qty,
  tracked: true,
  sold30,
  daysLeft: sold30 ? Math.floor(qty / (sold30 / 30)) : null,
});

type Variant = ReturnType<typeof variant>;

function product(id: string, title: string, variants: Variant[]) {
  const inStock = variants.reduce((sum, { qty }) => sum + qty, 0);
  const sold30 = variants.reduce((sum, one) => sum + one.sold30, 0);
  const { daysLeft } = variant('', '', inStock, sold30);
  return { id, title, image: null, tracked: true, inStock, sold30, daysLeft, variants };
}

/** What an inventory manager of the phone tests has to look after. */
export const fakeStock = {
  days: 30,
  summary: { products: 4, out: 1, low: 1, units: 101, sold30: 104, suppliesLow: 1 },
  products: [
    product('7001', 'Pearl Ring', [
      variant('Gold', 'RNG001', 11, 24),
      variant('Silver', 'RNG002', 2, 18),
    ]),
    product('7002', 'Charm Bracelet', [variant('', 'BRC001', 0, 32)]),
    product('7003', 'Gold Necklace', [variant('', 'NCK001', 6, 30)]),
    product('7004', 'Gift Card Holder', [variant('', 'GFT001', 82, 0)]),
  ],
  supplies: [
    {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Mailer bag',
      onHand: 40,
      used30: 240,
      daysLeft: 5,
      low: true,
    },
  ],
  sample: false,
  generatedAt: '2026-01-15T09:00:00.000Z',
};
