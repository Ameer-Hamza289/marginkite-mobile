import { HttpResponse } from 'msw';

import { fireEvent, openApp, screen, waitFor } from './support/app';
import { savedItems } from './support/secureStore';
import {
  answerDashboard,
  dashboard,
  get,
  me,
  order,
  orderList,
  reply,
  server,
} from './support/server';

// React Native's own test stand-in for pull-to-refresh drops the handler, so it could not be pulled.
jest.mock('react-native/Libraries/Components/RefreshControl/RefreshControl', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: (props: object) => createElement(View, { ...props, testID: 'pull-to-refresh' }),
  };
});

async function openOrders(path = '/orders', ...handlers: Parameters<typeof server.use>) {
  savedItems.set('marginkite.session', 'tok-1');
  server.use(...handlers);
  await openApp(path);
}
const tab = (name: string) => screen.getByRole('button', { name });
const search = (term: string) => fireEvent.changeText(screen.getByLabelText('Search orders'), term);
const pull = () => fireEvent(screen.getByTestId('pull-to-refresh'), 'refresh');
const notConnected = { status: 'demo', error: null };

describe('orders', () => {
  it('opens on the orders to confirm, with a count on every tab', async () => {
    await openOrders();

    expect(
      await screen.findByLabelText(/^Order #1042, Ayesha Khan, Lahore, Rs 4,500, COD/),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Order #1041/)).not.toBeOnTheScreen();
    expect(tab('To confirm: 1')).toBeSelected();
    expect(tab('All: 2')).not.toBeSelected();
  });

  it('shows another stage, with its warnings', async () => {
    await openOrders();
    await screen.findByText(/^#1042 /);

    await fireEvent.press(tab('Ready to book: 1'));

    expect(await screen.findByText('Auto-booking failed')).toBeOnTheScreen();
    expect(screen.queryByText(/^#1042 /)).not.toBeOnTheScreen();
  });

  it('opens on the stage a Home task asked for', async () => {
    await openOrders('/orders?stage=flagged');

    expect(await screen.findByText(/^#1041 /)).toBeOnTheScreen();
    expect(tab('Needs attention: 1')).toBeSelected();
  });

  it('ignores a stage that does not exist', async () => {
    await openOrders('/orders?stage=nonsense');

    expect(await screen.findByText(/^#1042 /)).toBeOnTheScreen();
    expect(tab('To confirm: 1')).toBeSelected();
  });

  it('searches the open tab and offers the others when nothing is there', async () => {
    await openOrders();
    await screen.findByText(/^#1042 /);

    await search('0321 7654321');
    expect(await screen.findByText(/No order here matches/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Search all orders' }));

    expect(await screen.findByText(/^#1041 /)).toBeOnTheScreen();
  });

  it('empties the search in one press, which brings the orders back', async () => {
    await openOrders();
    await screen.findByText(/^#1042 /);

    await search('0321 7654321');
    expect(await screen.findByText(/No order here matches/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));

    expect(await screen.findByText(/^#1042 /)).toBeOnTheScreen();
    expect(screen.getByLabelText('Search orders')).toHaveProp('value', '');
  });

  it('says when a stage has no orders, and offers the rest', async () => {
    await openOrders('/orders?stage=returned');

    expect(await screen.findByText('No orders here')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Show all orders' }));

    expect(await screen.findByText(/^#1042 /)).toBeOnTheScreen();
    expect(tab('All: 2')).toBeSelected();
  });

  it.each([
    ['to_confirm', 'Nothing to confirm'],
    ['to_book', 'Nothing to book'],
    ['flagged', 'Nothing needs attention'],
  ])('says plainly when nothing is waiting at %s', async (stage, words) => {
    const nothingWaiting = { ...order, stage: 'delivered' };
    await openOrders(
      `/orders?stage=${stage}`,
      get('/api/ops/orders', reply({ ...orderList, rows: [nothingWaiting] })),
    );

    expect(await screen.findByText(words)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Show all orders' })).toBeOnTheScreen();
  });

  it('welcomes a store with no orders yet and offers to add one', async () => {
    await openOrders('/orders', get('/api/ops/orders', reply({ ...orderList, rows: [] })));

    expect(await screen.findByText('No orders yet')).toBeOnTheScreen();
    expect(screen.getByText(/New orders from Shopify show up here/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Show all orders' })).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Add an order' }));

    await waitFor(() => expect(screen).toHavePathname('/new-order'));
  });

  it('says Shopify is not connected and shows none of the sample orders', async () => {
    const connections = { shopify: notConnected, meta: notConnected, postex: notConnected };
    let asked = false;
    await openOrders(
      '/orders',
      get('/api/dashboard', answerDashboard({ connections })),
      get('/api/ops/orders', () => {
        asked = true;
        return HttpResponse.json(orderList);
      }),
    );

    expect(await screen.findByText(/Connect Shopify on the web dashboard/)).toBeOnTheScreen();
    expect(screen.queryByText(/^#1042 /)).not.toBeOnTheScreen();
    expect(asked).toBe(false);
  });

  it('refuses rows the server marks as sample ones', async () => {
    await openOrders('/orders', get('/api/ops/orders', reply({ ...orderList, sample: true })));

    expect(await screen.findByText(/Connect Shopify on the web dashboard/)).toBeOnTheScreen();
    expect(screen.queryByText(/^#1042 /)).not.toBeOnTheScreen();
  });

  it('shows no orders until it knows they are real, and lets that be retried', async () => {
    await openOrders('/orders', get('/api/dashboard', reply({ error: 'Shopify is slow' }, 500)));

    expect(await screen.findByText('Shopify is slow')).toBeOnTheScreen();
    expect(screen.queryByText(/^#1042 /)).not.toBeOnTheScreen();

    server.use(get('/api/dashboard', answerDashboard({ connections: dashboard.connections })));
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText(/^#1042 /)).toBeOnTheScreen();
  });

  it('shows a failed load with a retry', async () => {
    await openOrders(
      '/orders',
      get('/api/ops/orders', reply({ error: 'Courier list failed' }, 500)),
    );

    expect(await screen.findByText('Courier list failed')).toBeOnTheScreen();
    server.use(get('/api/ops/orders', reply(orderList)));
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText(/^#1042 /)).toBeOnTheScreen();
  });

  it('asks the server for fresh orders when pulled', async () => {
    let forced = false;
    await openOrders(
      '/orders',
      get('/api/ops/orders', ({ request }) => {
        forced ||= new URL(request.url).searchParams.has('refresh');
        return HttpResponse.json(orderList);
      }),
    );
    await screen.findByText(/^#1042 /);

    await pull();

    await waitFor(() => expect(forced).toBe(true));
  });

  it('keeps the orders, dated, when the phone goes offline', async () => {
    await openOrders(
      '/orders',
      get('/api/ops/orders', reply({ ...orderList, generatedAt: new Date().toISOString() })),
    );
    await screen.findByText(/^#1042 /);
    server.use(get('/api/ops/orders', () => HttpResponse.error()));

    await pull();

    expect(await screen.findByText(/^Offline. Showing data from /)).toBeOnTheScreen();
    expect(screen.getByText(/^#1042 /)).toBeOnTheScreen();
  });

  it('does not show half a list when the reply makes no sense', async () => {
    const rows = [{ ...order, total: 'lots' }];
    await openOrders('/orders', get('/api/ops/orders', reply({ rows })));

    expect(await screen.findByText(/does not understand/)).toBeOnTheScreen();
  });

  it('copes with a stage the app has not heard of', async () => {
    const rows = [{ ...order, stage: 'on_hold' }];
    await openOrders('/orders?stage=all', get('/api/ops/orders', reply({ rows })));

    expect(await screen.findByText(/^#1042 /)).toBeOnTheScreen();
  });

  it('explains that a store is created on the web when there is none', async () => {
    await openOrders('/orders', get('/api/me', reply({ ...me, store: null, stores: [] })));

    expect(await screen.findByText(/Create your store on the web/)).toBeOnTheScreen();
  });
});
