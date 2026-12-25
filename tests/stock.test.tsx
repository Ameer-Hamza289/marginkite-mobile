import { HttpResponse } from 'msw';

import { fakeStock } from '../e2e/stock';
import { fireEvent, openApp, screen, waitFor } from './support/app';
import { press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { get, meAs, reply, server } from './support/server';

// React Native's own test stand-in for pull-to-refresh drops the handler, so it could not be pulled.
jest.mock('react-native/Libraries/Components/RefreshControl/RefreshControl', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: (props: object) => createElement(View, { ...props, testID: 'pull-to-refresh' }),
  };
});

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-01-15T09:00:00Z') });
});

const supply = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Mailer bag',
  onHand: 40,
  lowAt: 50,
  usePer: 'parcel',
  qtyPer: 1,
  matchSkus: '',
  backOnReturn: false,
  used30: 240,
  daysLeft: 5,
  low: true,
};

/** An inventory manager. Whatever the server refuses such a person is refused here too. */
async function open(
  path: string,
  stock: Parameters<typeof reply>[0] = fakeStock,
  ...handlers: Parameters<typeof server.use>
) {
  savedItems.set('marginkite.session', 'tok-1');
  const refused: string[] = [];
  const refuse = (one: string) =>
    get(one, () => {
      refused.push(one);
      return HttpResponse.json({ error: "Inventory manager can't open this." }, { status: 403 });
    });
  server.use(
    ...handlers,
    ...['/api/dashboard', '/api/ops/orders', '/api/products', '/api/costing'].map(refuse),
    get('/api/me', reply(meAs('inventory'))),
    get('/api/desk/stock', reply(stock)),
    get('/api/supplies', reply({ supplies: [supply] })),
    get(`/api/supplies/${supply.id}/history`, reply({ moves: [] })),
  );
  await openApp(path);
  return refused;
}

describe('the Home of an inventory manager', () => {
  it('shows what is out, what runs low and what sells, without asking for more', async () => {
    const refused = await open('/');
    expect(await screen.findByLabelText('Out of stock: 1')).toBeOnTheScreen();
    expect(screen.getByLabelText('Sold in 30 days: 104')).toBeOnTheScreen();
    // Out of stock, and still the best seller.
    expect(screen.getAllByText('Charm Bracelet')).toHaveLength(2);
    expect(screen.getByText('Restock soon')).toBeOnTheScreen();
    expect(screen.queryByTestId('tab-orders')).not.toBeOnTheScreen();
    expect(refused).toEqual([]);
  });

  // Someone on several teams has to see whose stock it is, also during the long first read.
  it('names the store, while the stock is read and after', async () => {
    let answer = () => {};
    const held = new Promise<void>((resolve) => (answer = resolve));
    const slow = get('/api/desk/stock', async () => {
      await held;
      return HttpResponse.json(fakeStock);
    });
    await open('/', fakeStock, slow);
    await screen.findByText('Pearl House');
    expect(screen.getByLabelText('Loading stock')).toBeOnTheScreen();
    answer();
    expect(await screen.findByLabelText('Out of stock: 1')).toBeOnTheScreen();
    expect(screen.getByText('Pearl House')).toBeOnTheScreen();
  });

  it('says so when nothing runs low, and leaves out what there is none of', async () => {
    const products = fakeStock.products.filter(({ title }) => title === 'Gift Card Holder');
    await open('/', { ...fakeStock, products, supplies: [] });
    expect(await screen.findByText('Nothing is running low.')).toBeOnTheScreen();
    expect(screen.queryByText('Packing supplies')).not.toBeOnTheScreen();
    expect(screen.queryByText('Best sellers')).not.toBeOnTheScreen();
  });

  it('says in words which supplies run low, as on the supplies page', async () => {
    const [bag] = fakeStock.supplies;
    await open('/', { ...fakeStock, supplies: [{ ...bag, daysLeft: null }] });
    expect(await screen.findByLabelText('Mailer bag, 40 left, Running low')).toBeOnTheScreen();
  });

  it.each([
    ['the server fails', () => HttpResponse.json({ error: 'Database is busy' }, { status: 500 })],
    ['there is no reply', () => HttpResponse.error()],
  ])('offers to try again when %s, and then shows the stock', async (_, failure) => {
    let isDown = true;
    const down = get('/api/desk/stock', () => (isDown ? failure() : undefined));
    await open('/', fakeStock, down);
    expect(await screen.findByText('Could not load stock')).toBeOnTheScreen();

    isDown = false;
    await press('Try again');

    expect(await screen.findByLabelText('Out of stock: 1')).toBeOnTheScreen();
  });

  it('keeps the figures it has, saying they are old, when a later read fails', async () => {
    let isDown = false;
    const later = get('/api/desk/stock', () =>
      isDown ? HttpResponse.json({ error: 'Database is busy' }, { status: 500 }) : undefined,
    );
    await open('/', fakeStock, later);
    await screen.findByLabelText('Out of stock: 1');

    isDown = true;
    await fireEvent(screen.getByTestId('pull-to-refresh'), 'refresh');

    expect(await screen.findByText(/Database is busy/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Out of stock: 1')).toBeOnTheScreen();
  });

  it('shows nothing invented before Shopify is connected', async () => {
    await open('/', { ...fakeStock, sample: true });
    expect(await screen.findByText('Shopify is not connected')).toBeOnTheScreen();
    expect(screen.queryByText('Charm Bracelet')).not.toBeOnTheScreen();
  });
});

it('does not show the stock of the store someone was moved to', async () => {
  let isMoved = false;
  await open('/account');
  await screen.findByTestId('tab-home');
  server.use(
    get('/api/desk/stock', () => {
      isMoved = true;
      return HttpResponse.json(fakeStock);
    }),
    get('/api/me', () => {
      const { store, ...me } = meAs('inventory');
      return HttpResponse.json({ ...me, store: isMoved ? { ...store, id: 's2' } : store });
    }),
  );
  await fireEvent.press(screen.getByTestId('tab-home'));
  await waitFor(() => expect(isMoved).toBe(true));
  expect(screen.queryByText('Charm Bracelet')).not.toBeOnTheScreen();
});

describe('all stock', () => {
  it('opens from Home, with every size', async () => {
    await open('/');
    await press('All stock');
    expect(await screen.findByLabelText(/^Silver, RNG002 · 18 sold, 2 left/)).toBeOnTheScreen();
  });

  it('says in words what runs low, beside its colour', async () => {
    const [product] = fakeStock.products;
    const fewLeft = {
      ...product,
      title: 'Velvet Box',
      inStock: 3,
      sold30: 0,
      daysLeft: null,
      variants: [],
    };
    await open('/stock', { ...fakeStock, products: [fewLeft] });
    expect(await screen.findByLabelText(/^Velvet Box, .*3 left, Running low$/)).toBeOnTheScreen();
  });

  it('writes large counts the way the supplies beside them are written', async () => {
    const [product] = fakeStock.products;
    const many = { ...product, title: 'Velvet Box', inStock: 1200, sold30: 1500, variants: [] };
    await open('/stock', { ...fakeStock, products: [many] });
    expect(
      await screen.findByLabelText(/^Velvet Box, 1,500 sold in 30 days, 1,200 left/),
    ).toBeOnTheScreen();
  });

  it('can be searched by SKU and filtered', async () => {
    await open('/stock');
    await fireEvent.changeText(await screen.findByLabelText('Search stock'), 'nck001');
    expect(await screen.findByText('Gold Necklace')).toBeOnTheScreen();
    expect(screen.queryByText('Pearl Ring')).not.toBeOnTheScreen();
  });
});

describe('the pages about the business', () => {
  it('are only the supplies, to look at', async () => {
    await open('/business');
    expect(await screen.findByRole('button', { name: /^Packing supplies/ })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Expenses/ })).not.toBeOnTheScreen();
    await press(/^Packing supplies/);
    const bag = await screen.findByLabelText(/^Mailer bag, .*, 40, Running low$/);
    expect(screen.queryByRole('button', { name: 'Add supply' })).not.toBeOnTheScreen();
    await fireEvent.press(bag);
    expect(await screen.findByLabelText('In stock: 40')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Add stock' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeOnTheScreen();
  });

  it.each([
    '/expenses',
    '/costing',
    '/stats/pick',
    '/supplies/new',
    `/supplies/${supply.id}/restock`,
  ])('do not open by a link: %s', async (path) => {
    const refused = await open(path);
    expect(await screen.findByText('Not open to your role')).toBeOnTheScreen();
    expect(refused).toEqual([]);
  });
});
