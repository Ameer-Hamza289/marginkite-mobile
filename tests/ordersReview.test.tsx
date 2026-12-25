import { HttpResponse } from 'msw';
import { ScrollView } from 'react-native';

import { fireEvent, openApp, screen, waitFor } from './support/app';
import { savedItems } from './support/secureStore';
import { answerDashboard, get, order, orderList, reply, server } from './support/server';

// React Native's own test stand-in for pull-to-refresh drops the handler, so it could not be pulled.
jest.mock('react-native/Libraries/Components/RefreshControl/RefreshControl', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: (props: object) => createElement(View, { ...props, testID: 'pull-to-refresh' }),
  };
});

const shopify = (status: 'live' | 'demo' | 'error') => {
  const source = { status, error: null };
  return get(
    '/api/dashboard',
    answerDashboard({ connections: { shopify: source, meta: source, postex: source } }),
  );
};

async function openOrders(path = '/orders', ...handlers: Parameters<typeof server.use>) {
  savedItems.set('marginkite.session', 'tok-1');
  server.use(...handlers);
  await openApp(path);
}
const pull = () => fireEvent(screen.getByTestId('pull-to-refresh'), 'refresh');
const search = (term: string) => fireEvent.changeText(screen.getByLabelText('Search orders'), term);

describe('orders stay truthful', () => {
  it('drops the list when Shopify is disconnected, without asking for sample orders', async () => {
    let listReads = 0;
    await openOrders(
      '/orders',
      get('/api/ops/orders', () => {
        listReads += 1;
        return HttpResponse.json(orderList);
      }),
    );
    await screen.findByText(/^#1042 /);
    server.use(shopify('demo'));

    await pull();

    expect(await screen.findByText('Shopify is not connected')).toBeOnTheScreen();
    expect(screen.queryByText(/^#1042 /)).not.toBeOnTheScreen();
    expect(listReads).toBe(1);
  });

  it('keeps the list when Shopify has a brief problem', async () => {
    await openOrders();
    await screen.findByText(/^#1042 /);
    server.use(shopify('error'), get('/api/ops/orders', reply({ error: 'Shopify is slow' }, 500)));

    await pull();

    expect(await screen.findByText(/Shopify is slow/)).toBeOnTheScreen();
    expect(screen.getByText(/^#1042 /)).toBeOnTheScreen();
  });

  it("does not show another store's orders under this one", async () => {
    await openOrders('/orders', get('/api/ops/orders', reply({ ...orderList, storeId: 's2' })));

    expect(await screen.findByText(/open store changed/)).toBeOnTheScreen();
    expect(screen.queryByText(/^#1042 /)).not.toBeOnTheScreen();
  });

  it('can check again after Shopify is connected', async () => {
    await openOrders('/orders', shopify('demo'));
    await screen.findByText('Shopify is not connected');
    server.use(shopify('live'));

    await fireEvent.press(screen.getByRole('button', { name: 'Check again' }));

    expect(await screen.findByText(/^#1042 /)).toBeOnTheScreen();
  });

  it('says when the list was last updated', async () => {
    const generatedAt = new Date().toISOString();
    await openOrders('/orders', get('/api/ops/orders', reply({ ...orderList, generatedAt })));

    expect(await screen.findByText(/^Updated /)).toBeOnTheScreen();
  });

  it('gives a slow store more than a minute', async () => {
    let reads = 0;
    await openOrders(
      '/orders',
      get('/api/ops/orders', async () => {
        reads += 1;
        await new Promise((resolve) => setTimeout(resolve, 45_000));
        return HttpResponse.json(orderList);
      }),
    );

    await jest.advanceTimersByTimeAsync(46_000);

    expect(await screen.findByText(/^#1042 /)).toBeOnTheScreen();
    expect(reads).toBe(1);
  });
});

describe('finding an order', () => {
  it('brings the selected tab into view', async () => {
    const scrollTo = jest.spyOn(
      ScrollView.prototype as unknown as { scrollTo: () => void },
      'scrollTo',
    );
    await openOrders('/orders?stage=flagged');
    await screen.findByText(/^#1041 /);

    await fireEvent(screen.getByTestId('stage-flagged'), 'layout', {
      nativeEvent: { layout: { x: 900, y: 0, width: 100, height: 44 } },
    });

    expect(scrollTo).toHaveBeenCalledWith({ x: 884, animated: false });
  });

  it('forgets an old search when a Home task is tapped', async () => {
    await openOrders('/orders');
    await screen.findByText(/^#1042 /);
    await search('nobody');
    await fireEvent.press(screen.getByTestId('tab-home'));

    await fireEvent.press(await screen.findByRole('button', { name: 'To confirm: 4' }));

    await waitFor(() => expect(screen.getByLabelText('Search orders')).toHaveProp('value', ''));
    expect(screen.getByText(/^#1042 /)).toBeOnTheScreen();
  });

  it.each([
    ['high', 'High return risk'],
    ['medium', 'Return risk'],
  ])('warns about %s return risk', async (level, warning) => {
    const rows = [{ ...order, risk: { level } }];
    await openOrders('/orders', get('/api/ops/orders', reply({ rows })));

    expect(await screen.findByText(warning)).toBeOnTheScreen();
  });
});
