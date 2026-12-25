import { HttpResponse } from 'msw';
import { AccessibilityInfo } from 'react-native';

import { fireEvent, openApp, screen, waitFor } from './support/app';
import { savedItems } from './support/secureStore';
import { answerDashboard, dashboard, get, me, reply, server } from './support/server';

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
  await screen.findByRole('header', { name: 'Today' });
}
const pull = () => fireEvent(screen.getByTestId('pull-to-refresh'), 'refresh');
const notConnected = { status: 'demo', error: null };
const sampleConnections = { shopify: notConnected, meta: notConnected, postex: notConnected };

describe('home stays truthful over time', () => {
  it('never carries sample task counts over to a store that has just connected', async () => {
    await openHome(get('/api/dashboard', answerDashboard({ connections: sampleConnections })));
    await screen.findByText(/Connect Shopify/);
    server.use(
      get('/api/dashboard', answerDashboard()),
      get('/api/ops/orders', reply({ error: 'No answer from Shopify' }, 500)),
    );

    await pull();

    expect(
      await screen.findByText('MarginKite had a problem. Try again shortly.'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /To confirm/ })).not.toBeOnTheScreen();
  });

  it('refuses counts the server marks as sample ones', async () => {
    const counts = { to_confirm: 4, to_book: 2, flagged: 1 };
    await openHome(get('/api/ops/orders', reply({ counts, sample: true })));

    expect(await screen.findByText(/Connect Shopify/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /To confirm/ })).not.toBeOnTheScreen();
  });

  it("moves on to the new day when the store's midnight passes", async () => {
    const asked: string[] = [];
    await openHome(
      get('/api/dashboard', ({ request }) => {
        const from = new URL(request.url).searchParams.get('from');
        if (from) asked.push(from);
        return answerDashboard()({ request });
      }),
    );
    await screen.findByLabelText('Orders: 12');

    jest.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);
    await jest.advanceTimersByTimeAsync(61_000);

    await waitFor(() => expect(new Set(asked).size).toBe(2));
  });

  it("says when the phone's date does not match the server's", async () => {
    const lastYear = '2025-01-01T08:00:00Z';
    await openHome(get('/api/dashboard', answerDashboard({ generatedAt: lastYear })));

    expect(await screen.findAllByText(/date and time/)).not.toHaveLength(0);
    expect(screen.queryByLabelText(/^Orders:/)).not.toBeOnTheScreen();
  });

  it('asks the server for fresh figures when pulled', async () => {
    const forced: boolean[] = [];
    await openHome(
      get('/api/dashboard', ({ request }) => {
        forced.push(new URL(request.url).searchParams.has('refresh'));
        return answerDashboard()({ request });
      }),
    );
    await screen.findByLabelText('Orders: 12');
    expect(forced).not.toContain(true);

    await pull();

    await waitFor(() => expect(forced.filter(Boolean)).toHaveLength(2));
  });

  it("re-reads the store's currency when pulled", async () => {
    await openHome();
    await screen.findByLabelText('Revenue: Rs 45,600');
    server.use(get('/api/me', reply({ ...me, store: { ...me.store, currency: 'USD' } })));

    await pull();

    expect(await screen.findByLabelText('Revenue: $45,600')).toBeOnTheScreen();
  });

  it('dates the figures it keeps after the server fails', async () => {
    await openHome();
    await screen.findByLabelText('Orders: 12');
    server.use(get('/api/dashboard', reply({ error: 'Shopify is slow' }, 500)));

    await pull();

    expect(await screen.findAllByText(/^Showing data from /)).not.toHaveLength(0);
    expect(screen.getByLabelText('Orders: 12')).toBeOnTheScreen();
  });

  it('says it is offline once, not once per card', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await openHome();
    await screen.findByRole('button', { name: 'To confirm: 4' });
    announce.mockClear();
    server.use(
      get('/api/dashboard', () => HttpResponse.error()),
      get('/api/ops/orders', () => HttpResponse.error()),
    );

    await pull();

    expect(await screen.findByText('Offline.')).toBeOnTheScreen();
    expect(screen.queryByText(/Check your connection/)).not.toBeOnTheScreen();
    expect(announce.mock.calls).toEqual([['Offline.']]);
  });

  it("does not show another store's figures under this one", async () => {
    await openHome(get('/api/dashboard', answerDashboard({ storeId: 's2' })));

    expect(await screen.findAllByText(/open store changed/)).not.toHaveLength(0);
    expect(screen.queryByLabelText(/^Orders:/)).not.toBeOnTheScreen();
  });
});

describe('home marks figures it cannot trust', () => {
  it('does not show ad spend billed in another currency without an exchange rate', async () => {
    const metaAccount = { currency: 'USD', fx: 1 };
    await openHome(get('/api/dashboard', answerDashboard({ metaAccount })));

    expect(await screen.findByLabelText('Ad spend: Exchange rate not set')).toBeOnTheScreen();
  });

  it('shows converted ad spend', async () => {
    const metaAccount = { currency: 'USD', fx: 280 };
    await openHome(get('/api/dashboard', answerDashboard({ metaAccount })));

    expect(await screen.findByLabelText('Ad spend: Rs 3,000')).toBeOnTheScreen();
  });

  it('calls the return rate incomplete when a courier did not answer', async () => {
    const postex = { status: 'live', error: null, partial: ['Leopards'] };
    const connections = { ...dashboard.connections, postex };
    await openHome(get('/api/dashboard', answerDashboard({ connections })));

    expect(await screen.findByLabelText('Return rate: Incomplete')).toBeOnTheScreen();
  });

  it('keeps order figures when only the stock request failed', async () => {
    const failed = { status: 'error', error: 'timeout' };
    const ok = { status: 'live', error: null };
    const connections = { ...dashboard.connections, shopify: failed, orders: ok };
    await openHome(get('/api/dashboard', answerDashboard({ connections })));

    expect(await screen.findByLabelText('Orders: 12')).toBeOnTheScreen();
  });

  it('explains a time zone this phone does not know', async () => {
    const store = { ...me.store, timezone: 'Mars/Olympus' };
    savedItems.set('marginkite.session', 'tok-1');
    server.use(get('/api/me', reply({ ...me, store })));
    await openApp('/');

    expect(await screen.findByText(/does not know the time zone/)).toBeOnTheScreen();
  });
});
