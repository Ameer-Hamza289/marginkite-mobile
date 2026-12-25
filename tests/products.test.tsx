import { Alert, Linking } from 'react-native';
import { focusManager } from '@tanstack/react-query';
import { HttpResponse } from 'msw';

import { type Question, questions } from '@/shared/ui';

import { act, fireEvent, openApp, screen, waitFor } from './support/app';
import { button, press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { answerDashboard, get, patch, quietBusiness, server } from './support/server';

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
    server.use(...quietBusiness);
    await open('/business', list());
    await press(/^Products/);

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

  it('says that only the products changed last were searched, when there are more', async () => {
    const many = Array.from({ length: 300 }, (_, i) => listed(String(100 + i), `Bangle ${i}`));
    await open('/products', list(many));
    await button(/^Bangle 0,/);
    await fireEvent.changeText(screen.getByLabelText('Search products'), 'pearl');

    expect(
      await screen.findByText(
        'No product matches among the 300 changed last. Look for older ones in Shopify.',
      ),
    ).toBeOnTheScreen();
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

const field = (label: string, kind = 'Gold') => screen.getByLabelText(`${label}, ${kind}`);

/** Has the page read the product again, as when the person returns to the app. */
async function comeBack() {
  await act(() => focusManager.setFocused(false));
  await act(() => focusManager.setFocused(true));
  await act(() => jest.advanceTimersByTimeAsync(500));
}
afterEach(() => act(() => focusManager.setFocused(undefined)));
const withStock = (stock: number) => ({
  ...ring,
  variants: [{ ...ring.variants[0], stock }, ring.variants[1]],
});

describe('one product', () => {
  it('sends only what was changed, and shows it as saved', async () => {
    const held = await openRing();
    expect(await button('Save changes')).toBeDisabled();
    await fireEvent.changeText(field('In stock'), '25');
    await fireEvent.changeText(field('Price', 'Silver'), '2,100');
    await fireEvent.changeText(field('Price before the sale (optional)', 'Silver'), '2200');
    await press('Save changes');

    expect(await screen.findByText('Saved in Shopify.')).toBeOnTheScreen();
    expect(held.sent).toEqual([
      { inventoryItemId: 'item-1', stock: 25 },
      { variantId: '2', price: 2100, compareAtPrice: 2200 },
    ]);
  });

  it('never sends a saved stock again, as some may have been sold since', async () => {
    const held = await openRing((body) => {
      // One is sold right after the new stock is saved.
      if (body.stock === 25) held.now = withStock(24);
      return saved(body);
    });
    await fireEvent.changeText(field('In stock'), '25');
    await press('Save changes');
    await waitFor(() => expect(field('In stock')).toHaveDisplayValue('24'));

    await fireEvent.changeText(field('Price'), '2600');
    await press('Save changes');

    await waitFor(() => expect(held.sent).toHaveLength(2));
    expect(held.sent[1]).toEqual({ variantId: '1', price: 2600 });
  });

  it('asks again when the stock moved while it was typed', async () => {
    const held = await openRing();
    await fireEvent.changeText(field('In stock'), '10');
    held.now = withStock(6);
    await comeBack();
    await press('Save changes');

    expect(
      await screen.findByText('Shopify now has 6. Save again to replace that.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Not saved yet. Look at Gold.')).toBeOnTheScreen();
    expect(held.sent).toEqual([]);
    await press('Save changes');
    await waitFor(() => expect(held.sent).toEqual([{ inventoryItemId: 'item-1', stock: 10 }]));
  });

  it('does not undo a sale that came after the page was read', async () => {
    const held = await openRing();
    await fireEvent.changeText(field('In stock'), '10');
    // Sold in Shopify meanwhile; the page has not read it again.
    held.now = withStock(8);
    await press('Save changes');

    expect(
      await screen.findByText('Shopify now has 8. Save again to replace that.'),
    ).toBeOnTheScreen();
    expect(held.sent).toEqual([]);
    await press('Save changes');
    await waitFor(() => expect(held.sent).toEqual([{ inventoryItemId: 'item-1', stock: 10 }]));
  });

  it('sends nothing when the product cannot be checked right before', async () => {
    let isReadable = true;
    const read = get('/api/products/7', () =>
      isReadable
        ? HttpResponse.json(ring)
        : HttpResponse.json({ error: 'Shopify did not answer' }, { status: 500 }),
    );
    const sent = jest.fn();
    const change = patch('/api/products/7', () => {
      sent();
      return HttpResponse.json({ ok: true });
    });
    await open('/products/7', read, change, list());
    await fireEvent.changeText(await screen.findByLabelText('In stock, Gold'), '10');
    isReadable = false;
    await press('Save changes');

    expect(
      await screen.findByText(
        'Nothing was saved, as the product could not be checked first. Shopify did not answer',
      ),
    ).toBeOnTheScreen();
    expect(sent).not.toHaveBeenCalled();
    expect(field('In stock')).toHaveDisplayValue('10');
  });

  it('forgets a stock that was put back as it was', async () => {
    const held = await openRing();
    await fireEvent.changeText(field('In stock'), '1');
    await fireEvent.changeText(field('In stock'), '9');
    held.now = withStock(8);
    await comeBack();

    await waitFor(() => expect(field('In stock')).toHaveDisplayValue('8'));
    expect(await button('Save changes')).toBeDisabled();
  });

  it.each([
    ['the connection drops', () => HttpResponse.error()],
    ['the server stops halfway', () => HttpResponse.json({ error: 'Broken' }, { status: 500 })],
  ])('sees that it was saved all the same when %s', async (_, answer) => {
    const held = await openRing(() => {
      held.now = withStock(25);
      return answer();
    });
    await fireEvent.changeText(field('In stock'), '25');
    await press('Save changes');
    await waitFor(() => expect(held.sent).toHaveLength(1));
    await screen.findByText(/It may still have been saved/);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled(),
    );

    // Never sent again, whatever is sold or changed later.
    held.now = withStock(24);
    await comeBack();
    await waitFor(() => expect(field('In stock')).toHaveDisplayValue('24'));
  });

  it('keeps Save off after an unclear end until the product could be read again', async () => {
    const held = await openRing(() => {
      held.now = { broken: true };
      return HttpResponse.json({ error: 'Broken' }, { status: 500 });
    });
    await fireEvent.changeText(field('In stock'), '25');
    await press('Save changes');
    await screen.findByText(/It may still have been saved/);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled(),
    );

    held.now = ring;
    await comeBack();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled());
  });

  it('leaves the price before the sale alone when only the price is typed', async () => {
    const zero = { ...ring, variants: [{ ...ring.variants[0], compareAtPrice: 0 }] };
    const held = await openRing(saved, zero);
    await fireEvent.changeText(field('Price'), '2400');
    await press('Save changes');
    await waitFor(() => expect(held.sent).toEqual([{ variantId: '1', price: 2400 }]));
  });

  it('does not raise the price above the price before the sale that Shopify has', async () => {
    const onSale = { ...ring, variants: [{ ...ring.variants[0], compareAtPrice: 3000 }] };
    const held = await openRing(saved, onSale);
    await fireEvent.changeText(field('Price'), '3200');
    await press('Save changes');

    expect(
      await screen.findByText('Now less than the price: raise it or leave it empty'),
    ).toBeOnTheScreen();
    expect(held.sent).toEqual([]);
    await fireEvent.changeText(field('Price before the sale (optional)'), '');
    await press('Save changes');

    await waitFor(() =>
      expect(held.sent).toEqual([{ variantId: '1', price: 3200, compareAtPrice: null }]),
    );
  });

  it('saves once when pressed twice', async () => {
    const held = await openRing();
    await fireEvent.changeText(field('In stock'), '25');
    const save = await button('Save changes');
    await fireEvent.press(save);
    await fireEvent.press(save);
    expect(await screen.findByText('Saved in Shopify.')).toBeOnTheScreen();
    expect(held.sent).toHaveLength(1);
  });

  it('counts an amount written another way as no change', async () => {
    await openRing();
    await fireEvent.changeText(field('Price'), '2,500');
    expect(await button('Save changes')).toBeDisabled();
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
    await press('Save changes');

    expect(await screen.findByText(problem)).toBeOnTheScreen();
    expect(held.sent).toEqual([]);
  });

  it('keeps what was not saved when it fails halfway, so it can be saved again', async () => {
    let isBroken = true;
    const held = await openRing(({ inventoryItemId }) => {
      if (inventoryItemId === 'item-1') held.now = withStock(1);
      return isBroken && inventoryItemId === 'item-2'
        ? HttpResponse.json({ error: 'Update stock: throttled' }, { status: 500 })
        : HttpResponse.json({ ok: true });
    });
    await fireEvent.changeText(field('In stock'), '1');
    await fireEvent.changeText(field('In stock', 'Silver'), '2');
    await press('Save changes');
    expect(await screen.findByText(/throttled.*It may still have been saved/)).toBeOnTheScreen();
    expect(field('In stock', 'Silver')).toHaveDisplayValue('2');

    isBroken = false;
    await press('Save changes');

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
    expect(screen.queryByLabelText(/^In stock/)).not.toBeOnTheScreen();
    expect(screen.getByText("It is not kept at your store's main location.")).toBeOnTheScreen();
    expect(screen.getByText(/first 100 variants/)).toBeOnTheScreen();
    expect(screen.getByText(/still order this product when none is left/)).toBeOnTheScreen();
  });

  it('opens the product in Shopify', async () => {
    const openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    await openRing();
    await press('Open in Shopify');
    expect(openUrl).toHaveBeenCalledWith(ring.adminUrl);
  });

  it('says so when the phone cannot open Shopify', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no app'));
    const alert = jest.spyOn(Alert, 'alert');
    await openRing();
    await press('Open in Shopify');
    await waitFor(() => expect(alert).toHaveBeenCalledWith('Could not open', expect.any(String)));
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
