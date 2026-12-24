import { HttpResponse } from 'msw';

import { fireEvent, openApp, screen, waitFor } from './support/app';
import { savedItems } from './support/secureStore';
import { get, meAs, orderDetail, orderList, reply, server } from './support/server';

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

describe('customer support', () => {
  it('sees what waits on Home without asking for the figures', async () => {
    const asked = await openAs('support', '/', ['/api/dashboard']);

    expect(await screen.findByLabelText('To confirm: 4')).toBeOnTheScreen();
    expect(screen.queryByText('Today')).not.toBeOnTheScreen();
    expect(screen.queryByText('Last 30 days')).not.toBeOnTheScreen();
    expect(asked).toEqual([]);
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

it('sends an inventory manager to the web, without the pages about orders', async () => {
  const asked = await openAs('inventory', '/', ['/api/dashboard', '/api/ops/orders']);

  expect(await screen.findByText('Your stock is on the web for now')).toBeOnTheScreen();
  await waitFor(() => expect(screen.queryByTestId('tab-orders')).not.toBeOnTheScreen());
  expect(screen.getByTestId('tab-account')).toBeOnTheScreen();
  expect(asked).toEqual([]);
});
