import { HttpResponse } from 'msw';

import { fireEvent, openApp, screen, waitFor } from './support/app';
import { savedItems } from './support/secureStore';
import { answerDashboard, dashboard, get, me, reply, server } from './support/server';

const failed = { status: 'error', error: 'timeout' } as const;
const notConnected = { status: 'demo', error: null } as const;

// React Native's own test stand-in for pull-to-refresh drops the handler, so it could not be pulled.
jest.mock('react-native/Libraries/Components/RefreshControl/RefreshControl', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: (props: object) => createElement(View, { ...props, testID: 'pull-to-refresh' }),
  };
});

async function openHome(...handlers: Parameters<typeof server.use>) {
  savedItems.set('marginkite.session', 'tok-1');
  server.use(...handlers);
  await openApp('/');
}

const withConnections = (parts: Partial<typeof dashboard.connections>) =>
  get('/api/dashboard', answerDashboard({ connections: { ...dashboard.connections, ...parts } }));

describe('home', () => {
  it("shows today's figures, the return rate and the waiting tasks", async () => {
    await openHome();

    expect(await screen.findByLabelText('Orders: 12')).toBeOnTheScreen();
    expect(screen.getByLabelText('Revenue: Rs 45,600')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ad spend: Rs 3,000')).toBeOnTheScreen();
    expect(await screen.findByLabelText('Return rate: 13%')).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'To confirm: 4' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Ready to book: 2' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Needs attention: 1' })).toBeOnTheScreen();
  });

  it("asks for today in the store's time zone", async () => {
    const asked: (string | null)[] = [];
    await openHome(
      get('/api/dashboard', ({ request }) => {
        asked.push(new URL(request.url).searchParams.get('from'));
        return answerDashboard()({ request });
      }),
    );

    await screen.findByLabelText('Orders: 12');
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());
    await waitFor(() => expect(asked).toEqual(expect.arrayContaining([today, null])));
  });

  it('opens the orders list from a task', async () => {
    await openHome();

    await fireEvent.press(await screen.findByRole('button', { name: 'Ready to book: 2' }));

    expect(await screen.findByTestId('screen-title-orders')).toBeOnTheScreen();
  });

  it('never shows sample figures as real ones', async () => {
    await openHome(
      get(
        '/api/dashboard',
        answerDashboard({
          sample: { kind: 'made-up' },
          connections: { shopify: notConnected, meta: notConnected, postex: notConnected },
        }),
      ),
    );

    expect(await screen.findByLabelText('Orders: Not connected')).toBeOnTheScreen();
    expect(screen.getByLabelText('Revenue: Not connected')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ad spend: Not connected')).toBeOnTheScreen();
    expect(await screen.findByLabelText('Return rate: Not connected')).toBeOnTheScreen();
    expect(screen.queryByText(/45,600/)).not.toBeOnTheScreen();
  });

  it('never shows the zeros of a failed source as real ones', async () => {
    await openHome(withConnections({ shopify: failed }));

    expect(await screen.findByLabelText('Orders: Unavailable')).toBeOnTheScreen();
    expect(screen.getByLabelText('Revenue: Unavailable')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ad spend: Rs 3,000')).toBeOnTheScreen();
    expect(await screen.findByLabelText('Return rate: Unavailable')).toBeOnTheScreen();
  });

  it.each([
    ['not connected', notConnected, 'Not connected'],
    ['failing', failed, 'Unavailable'],
  ])('hides courier-based figures when couriers are %s', async (_case, postex, shown) => {
    await openHome(withConnections({ postex }));

    expect(await screen.findByLabelText(`Return rate: ${shown}`)).toBeOnTheScreen();
    expect(screen.getByLabelText('Orders: 12')).toBeOnTheScreen();
  });

  it('draws the sales of the last 30 days', async () => {
    const series = [
      { label: '2026-01-14', revenue: 9000 },
      { label: '2026-01-15', revenue: 4000 },
    ];
    await openHome(get('/api/dashboard', answerDashboard({ series })));

    expect(await screen.findByLabelText(/Best day: Jan 14, Rs 9,000/)).toBeOnTheScreen();
  });

  it.each([
    ['sample', notConnected],
    ['failed', failed],
  ])('never draws %s sales as real ones', async (_case, shopify) => {
    const series = [{ label: '2026-01-14', revenue: 9000 }];
    const connections = { ...dashboard.connections, shopify };
    await openHome(get('/api/dashboard', answerDashboard({ series, connections })));

    expect(await screen.findByLabelText(/^Total revenue: /)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/Best day/)).not.toBeOnTheScreen();
  });

  it('says when no parcel has finished yet', async () => {
    const kpis = { ...dashboard.kpis, returnRate: null };
    await openHome(get('/api/dashboard', answerDashboard({ kpis })));

    expect(await screen.findByLabelText('Return rate: No finished parcels')).toBeOnTheScreen();
  });

  it('keeps the figures when the tasks fail, and lets them be retried', async () => {
    await openHome(get('/api/ops/orders', reply({ error: 'Shopify did not answer' }, 500)));

    expect(
      await screen.findByText('MarginKite had a problem. Try again shortly.'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Orders: 12')).toBeOnTheScreen();

    server.use(
      get('/api/ops/orders', reply({ counts: { to_confirm: 7, to_book: 0, flagged: 0 } })),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Try again: Waiting for you' }));

    expect(await screen.findByRole('button', { name: 'To confirm: 7' })).toBeOnTheScreen();
  });

  // Without Shopify the server counts the orders of its invented sample store, and does not say so.
  it('never counts sample orders as waiting tasks', async () => {
    await openHome(withConnections({ shopify: notConnected }));

    expect(await screen.findByText(/Connect Shopify on the web dashboard/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /To confirm/ })).not.toBeOnTheScreen();
  });

  it('shows no task counts until it knows they are not sample ones', async () => {
    await openHome(get('/api/dashboard', reply({ error: 'No answer from Shopify' }, 500)));

    expect(
      await screen.findAllByText('MarginKite had a problem. Try again shortly.'),
    ).not.toHaveLength(0);
    expect(screen.queryByRole('button', { name: /To confirm/ })).not.toBeOnTheScreen();
  });

  it('does not show half a screen when the reply makes no sense', async () => {
    await openHome(get('/api/dashboard', reply({ kpis: {} })));

    expect(await screen.findAllByText(/does not understand/)).not.toHaveLength(0);
    expect(screen.queryByLabelText(/^Orders:/)).not.toBeOnTheScreen();
  });

  it('keeps the last figures and says they are old when the phone goes offline', async () => {
    await openHome();
    await screen.findByLabelText('Orders: 12');
    server.use(get('/api/dashboard', () => HttpResponse.error()));

    await fireEvent(screen.getByTestId('pull-to-refresh'), 'refresh');

    expect(await screen.findByText('Offline.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Orders: 12')).toBeOnTheScreen();
    expect(screen.getAllByText(/^Showing data from /)).not.toHaveLength(0);
  });

  it('explains that a store is created on the web when there is none', async () => {
    await openHome(get('/api/me', reply({ ...me, store: null, stores: [] })));

    expect(await screen.findByText(/Create your store on the web/)).toBeOnTheScreen();
  });
});
