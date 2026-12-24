import { Linking } from 'react-native';
import { HttpResponse } from 'msw';

import { type Question, questions } from '@/shared/ui';

import { fireEvent, openApp, screen, waitFor } from './support/app';
import { button, press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { answerDashboard, get, patch, server } from './support/server';

const variant = (id: string, title: string, price: number, stock: number | null) => ({
  id,
  title,
  price,
  compareAtPrice: null as number | null,
  sku: `SKU-${id}`,
  stock,
  inventoryItemId: `item-${id}`,
});
const ring = {
  numericId: '7',
  title: 'Pearl Ring',
  status: 'ACTIVE',
  adminUrl: 'https://shop.example.com/admin/products/7',
  media: [{ url: null }],
  tracked: true,
  continueSelling: false,
  tooManyVariants: false,
  variants: [variant('1', 'Gold', 2500, 9), variant('2', 'Silver', 2200, 4)],
};
const listed = (numericId: string, title: string, more: object = {}) => ({
  numericId,
  title,
  status: 'ACTIVE',
  totalInventory: 13,
  tracksInventory: true,
  image: null,
  variants: [{ price: 2500, sku: `${title.slice(0, 2).toUpperCase()}-1` }],
  ...more,
});
const products = [
  listed('7', 'Pearl Ring', { variants: ring.variants }),
  listed('8', 'Leather Strap', { totalInventory: 0 }),
  listed('9', 'Rose Bracelet', { status: 'DRAFT', tracksInventory: false }),
];

async function open(path: string, ...handlers: Parameters<typeof server.use>) {
  savedItems.set('marginkite.session', 'tok-1');
  server.use(...handlers);
  await openApp(path);
}

const list = (all: object[] = products) => get('/api/products', () => HttpResponse.json(all));

describe('the list of products', () => {
  it('opens from the Business tab with prices, stock and status', async () => {
    await open('/business', list());
    await press('Products');

    expect(await button('Pearl Ring, From Rs 2,200, 13 in stock, Active')).toBeOnTheScreen();
    expect(await button('Leather Strap, Rs 2,500, Out of stock, Active')).toBeOnTheScreen();
    expect(await button('Rose Bracelet, Rs 2,500, Stock not counted, Draft')).toBeOnTheScreen();
  });

  it('finds by words of the name or by SKU', async () => {
    await open('/products', list());
    await button(/^Pearl Ring/);
    const search = screen.getByLabelText('Search products');

    await fireEvent.changeText(search, 'strap leather');
    await waitFor(() => expect(screen.queryByText('Pearl Ring')).toBeNull());
    expect(screen.getByText('Leather Strap')).toBeOnTheScreen();
    await fireEvent.changeText(search, 'sku-2');
    expect(await screen.findByText('Pearl Ring')).toBeOnTheScreen();
    await fireEvent.changeText(search, 'nothing like it');
    expect(await screen.findByText('Nothing found')).toBeOnTheScreen();
  });

  it('shows only what is running out', async () => {
    await open('/products', list());
    await press(/^Low stock/);

    expect(await screen.findByText('Leather Strap')).toBeOnTheScreen();
    expect(screen.queryByText('Pearl Ring')).not.toBeOnTheScreen();
    // Shopify does not count this one, so nobody knows.
    expect(screen.queryByText('Rose Bracelet')).not.toBeOnTheScreen();
  });

  it('says so when there are none', async () => {
    await open('/products', list([]));
    expect(await screen.findByText('No products yet')).toBeOnTheScreen();
  });

  it('does not show the invented products of a store without Shopify', async () => {
    const demo = { status: 'demo', error: null };
    const connections = { shopify: demo, meta: demo, postex: demo };
    await open('/products', list(), get('/api/dashboard', answerDashboard({ connections })));

    expect(await screen.findByText('Shopify is not connected')).toBeOnTheScreen();
    expect(screen.queryByText('Pearl Ring')).not.toBeOnTheScreen();
  });
});

type Send = (body: Record<string, unknown>) => Response;
const saved: Send = () => HttpResponse.json({ ok: true });

/** The product's page, with this as the server's answer to changes. */
async function openRing(answer: Send = saved, first: object = ring) {
  const held = { now: first, sent: [] as object[] };
  const change = patch('/api/products/7', async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    held.sent.push(body);
    return answer(body) as never;
  });
  const read = get('/api/products/7', () => HttpResponse.json(held.now));
  await open('/products/7', read, change, list());
  await screen.findByText('Pearl Ring');
  return held;
}

const field = (label: string, which = 0) => screen.getAllByLabelText(label)[which]!;

describe('one product', () => {
  it('sends only what was changed, and shows it as saved', async () => {
    const held = await openRing();
    expect(await button('Save')).toBeDisabled();
    await fireEvent.changeText(field('In stock'), '25');
    await fireEvent.changeText(field('Price', 1), '2,100');
    await fireEvent.changeText(field('Price before the sale (optional)', 1), '2200');
    await press('Save');

    expect(await screen.findByText('Saved in Shopify.')).toBeOnTheScreen();
    expect(held.sent).toEqual([
      { inventoryItemId: 'item-1', stock: 25 },
      { variantId: '2', price: 2100, compareAtPrice: 2200 },
    ]);
  });

  it('never sends a saved stock again, as some may have been sold since', async () => {
    const held = await openRing();
    held.now = { ...ring, variants: [{ ...ring.variants[0], stock: 24 }, ring.variants[1]] };
    await fireEvent.changeText(field('In stock'), '25');
    await press('Save');
    await waitFor(() => expect(field('In stock')).toHaveDisplayValue('24'));

    await fireEvent.changeText(field('Price'), '2600');
    await press('Save');

    await waitFor(() => expect(held.sent).toHaveLength(2));
    expect(held.sent[1]).toEqual({ variantId: '1', price: 2600, compareAtPrice: null });
  });

  it('counts an amount written another way as no change', async () => {
    await openRing();
    await fireEvent.changeText(field('Price'), '2,500');
    expect(await button('Save')).toBeDisabled();
  });

  it.each([
    ['In stock', '-1', 'Enter a whole number, such as 12'],
    ['In stock', '', 'Enter a whole number, such as 12'],
    ['Price', '0', 'Enter a price, such as 2500'],
    ['Price', '', 'Enter a price, such as 2500'],
    ['Price before the sale (optional)', '2000', 'Enter more than the price, or leave it empty'],
  ])('does not send %s "%s"', async (label, typed, problem) => {
    const held = await openRing();
    await fireEvent.changeText(field(label), typed);
    await press('Save');

    expect(await screen.findByText(problem)).toBeOnTheScreen();
    expect(held.sent).toEqual([]);
  });

  it('keeps what was not saved when it fails halfway, so it can be saved again', async () => {
    let isBroken = true;
    const held = await openRing(({ inventoryItemId }) =>
      isBroken && inventoryItemId === 'item-2'
        ? HttpResponse.json({ error: 'Update stock: throttled' }, { status: 500 })
        : HttpResponse.json({ ok: true }),
    );
    held.now = { ...ring, variants: [{ ...ring.variants[0], stock: 1 }, ring.variants[1]] };
    await fireEvent.changeText(field('In stock', 0), '1');
    await fireEvent.changeText(field('In stock', 1), '2');
    await press('Save');
    expect(await screen.findByText(/throttled.*It may still have been saved/)).toBeOnTheScreen();
    expect(field('In stock', 1)).toHaveDisplayValue('2');

    isBroken = false;
    await press('Save');

    expect(await screen.findByText('Saved in Shopify.')).toBeOnTheScreen();
    expect(held.sent.slice(2)).toEqual([{ inventoryItemId: 'item-2', stock: 2 }]);
  });

  it('asks before what was typed is lost', async () => {
    const ask = jest.spyOn(questions, 'ask').mockResolvedValue(false);
    await open(
      '/products',
      list(),
      get('/api/products/7', () => HttpResponse.json(ring)),
    );
    await press(/^Pearl Ring/);
    await screen.findByText('Gold');
    await fireEvent.changeText(field('In stock'), '1');
    await press('Back');

    await waitFor(() =>
      expect(ask).toHaveBeenCalledWith(expect.objectContaining({ title: 'Discard your changes?' })),
    );
    expect(field('In stock')).toHaveDisplayValue('1');
  });

  it('hides a product after a yes, and offers to publish it again', async () => {
    const asked: Question[] = [];
    const answers = [false, true];
    jest.spyOn(questions, 'ask').mockImplementation(async (question) => {
      asked.push(question);
      return answers.shift()!;
    });
    const held = await openRing();
    await press('Hide from the store');
    expect(held.sent).toEqual([]);
    held.now = { ...ring, status: 'DRAFT' };
    await press('Hide from the store');

    expect(await button('Publish')).toBeOnTheScreen();
    expect(asked[0]?.text).toContain('Pearl Ring');
    expect(held.sent).toEqual([{ status: 'DRAFT' }]);
  });

  it('says what it cannot change', async () => {
    const strange = {
      ...ring,
      continueSelling: true,
      tooManyVariants: true,
      variants: [variant('1', 'Default Title', 2500, null)],
    };
    await openRing(saved, strange);

    expect(await screen.findByText('Price and stock')).toBeOnTheScreen();
    expect(screen.queryByLabelText('In stock')).not.toBeOnTheScreen();
    expect(screen.getByText('Shopify does not count this one.')).toBeOnTheScreen();
    expect(screen.getByText(/first 100 variants/)).toBeOnTheScreen();
    expect(screen.getByText(/still order this product when none is left/)).toBeOnTheScreen();
  });

  it('opens the product in Shopify', async () => {
    const openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    await openRing();
    await press('Open in Shopify');
    expect(openUrl).toHaveBeenCalledWith(ring.adminUrl);
  });

  it('says so when it is no longer in Shopify', async () => {
    const gone = { error: 'Product not found in Shopify' };
    await open(
      '/products/7',
      get('/api/products/7', () => HttpResponse.json(gone, { status: 404 })),
    );
    expect(await screen.findByText('Product not found in Shopify')).toBeOnTheScreen();
  });
});
