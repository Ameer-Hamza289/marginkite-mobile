import { HttpResponse } from 'msw';

import { fireEvent, openApp, screen, waitFor } from './support/app';
import { answerQuestions, newOrder, open, press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { get, meAs, orderDetail, orderList, post, reply, server } from './support/server';

/** Signs in with a role, and has the server refuse what that role may not open. */
async function openAs(role: string, path: string, refused: string[] = []) {
  savedItems.set('marginkite.session', 'tok-1');
  const asked: string[] = [];
  const refuse = (one: string) =>
    get(one, () => {
      asked.push(one);
      return HttpResponse.json({ error: "You can't open this." }, { status: 403 });
    });
  server.use(get('/api/me', reply(meAs(role))), ...refused.map(refuse));
  await openApp(path);
  return asked;
}

it.each(['owner', 'admin', 'manager', 'staff', 'a role added later'])(
  'shows the whole Home to: %s',
  async (role) => {
    await openAs(role, '/');
    expect(await screen.findByText('Today')).toBeOnTheScreen();
    expect(screen.getByTestId('tab-orders')).toBeOnTheScreen();
  },
);

it('lets someone in who has a new role in another of their stores', async () => {
  const me = { ...meAs('owner'), stores: [{ id: 's9', name: 'Third Shop', role: 'support' }] };
  savedItems.set('marginkite.session', 'tok-1');
  server.use(get('/api/me', reply(me)));
  await openApp('/account');
  expect(await screen.findByText('Third Shop')).toBeOnTheScreen();
});

it('shows no errors for figures that a role added later may not see', async () => {
  await openAs('a role added later', '/', ['/api/dashboard']);
  expect(await screen.findByLabelText('To confirm: 4')).toBeOnTheScreen();
  expect(screen.queryByText('Today')).not.toBeOnTheScreen();
  expect(screen.queryByText('You are not allowed to do this.')).not.toBeOnTheScreen();
});

it('closes the orders to someone whose role changes while they are open', async () => {
  await openAs('owner', '/orders');
  await screen.findByText(/^#1042 /);
  server.use(
    get('/api/me', reply(meAs('inventory'))),
    get('/api/ops/orders/1042', reply(orderDetail)),
    get('/api/desk/stock', reply({ error: 'Not today' }, 400)),
  );
  await fireEvent.press(screen.getByText(/^#1042 /));
  await fireEvent.press(await screen.findByRole('button', { name: 'Go to Home' }));
  expect(await screen.findByText('Could not load stock')).toBeOnTheScreen();
  expect(screen.queryByTestId('tab-orders')).not.toBeOnTheScreen();
});

// The role may have changed since it was read, which decides what there is to press.
it('reads the role again when the server refuses a change, and does not send it again', async () => {
  let roleReads = 0;
  const readsWhenSent: number[] = [];
  const role = get('/api/me', () => {
    roleReads += 1;
    return HttpResponse.json(meAs('support'));
  });
  const confirm = post('/api/ops/orders/1042/confirm', () => {
    readsWhenSent.push(roleReads);
    return HttpResponse.json({ error: 'Support cannot confirm orders' }, { status: 403 });
  });
  answerQuestions(true);
  await open('/order/1042', newOrder, role, confirm);

  await press('Confirm order');

  expect(await screen.findByText(/Support cannot confirm orders/)).toBeOnTheScreen();
  await waitFor(() => expect(roleReads).toBeGreaterThan(readsWhenSent[0] ?? Infinity));
  expect(readsWhenSent).toHaveLength(1);
});

describe('customer support', () => {
  it('has no Business tab', async () => {
    await openAs('support', '/');
    await screen.findByLabelText('To confirm: 4');
    expect(screen.queryByTestId('tab-business')).not.toBeOnTheScreen();
  });

  it('is told so when led to a page about figures', async () => {
    const asked = await openAs('support', '/expenses', ['/api/expenses']);
    expect(await screen.findByText('Not open to your role')).toBeOnTheScreen();
    expect(screen.getByText(/Your role cannot open the store's figures\./)).toBeOnTheScreen();
    expect(asked).toEqual([]);
  });

  it('is told what it cannot open when led to the pages about the business', async () => {
    await openAs('support', '/business');
    expect(await screen.findByText('Not open to your role')).toBeOnTheScreen();
    expect(
      screen.getByText(/Your role cannot open the pages about the business\./),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Go to Home' }));
    expect(await screen.findByLabelText('To confirm: 4')).toBeOnTheScreen();
  });

  it('sees what waits on Home without asking for the figures', async () => {
    const asked = await openAs('support', '/', ['/api/dashboard']);

    expect(await screen.findByLabelText('To confirm: 4')).toBeOnTheScreen();
    expect(screen.queryByText('Today')).not.toBeOnTheScreen();
    expect(screen.queryByText('Last 30 days')).not.toBeOnTheScreen();
    expect(asked).toEqual([]);
  });

  it('can track a parcel from Home, and gets back there', async () => {
    await openAs('support', '/');
    await fireEvent.press(await screen.findByRole('button', { name: 'Track a parcel' }));
    expect(await screen.findByLabelText('Tracking number')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('back'));
    expect(await screen.findByLabelText('To confirm: 4')).toBeOnTheScreen();
  });

  it('gets Home from a tracking page that was opened by a link', async () => {
    await openAs('support', '/shipping/track');
    await screen.findByLabelText('Tracking number');
    await fireEvent.press(screen.getByTestId('back'));
    expect(await screen.findByLabelText('To confirm: 4')).toBeOnTheScreen();
  });

  it('is told that Shopify is not connected instead of seeing invented counts', async () => {
    server.use(get('/api/ops/orders', reply({ ...orderList, sample: true })));
    await openAs('support', '/', ['/api/dashboard']);
    expect(
      await screen.findByText('Connect Shopify on the web dashboard to see your tasks.'),
    ).toBeOnTheScreen();
  });

  it('opens an order, which comes without its profit', async () => {
    const { economics: _hidden, ...order } = orderDetail;
    server.use(get('/api/ops/orders/1042', reply(order)));
    await openAs('support', '/orders', ['/api/dashboard']);
    await fireEvent.press(await screen.findByText(/^#1042 /));

    expect(await screen.findByText('1× Pearl Watch (Gold)')).toBeOnTheScreen();
    expect(screen.queryByText('Profit')).not.toBeOnTheScreen();
  });
});

it.each([
  '/orders',
  '/order/1042',
  '/new-order',
  '/several-orders?ids=1042',
  '/load-sheet',
  '/follow-ups',
  '/follow-ups/write?tracking=PX-1',
  '/shipping/track',
])('asks for no orders when an inventory manager is led to %s', async (path) => {
  const asked = await openAs('inventory', path, ['/api/ops/orders', '/api/ops/orders/1042']);
  expect(await screen.findByText('Not open to your role')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'New order' })).not.toBeOnTheScreen();
  expect(asked).toEqual([]);
});

it('does not say that Shopify is missing to someone who was taken off the team', async () => {
  await openAs('owner', '/');
  await screen.findByText('Today');
  server.use(
    get('/api/me', reply({ ...meAs('owner'), store: null, stores: [], connections: null })),
  );
  await fireEvent.press(screen.getByTestId('tab-orders'));
  expect(await screen.findByText('No store yet')).toBeOnTheScreen();
});
