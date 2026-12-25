import { HttpResponse } from 'msw';

import { planAfter, profitOf } from '@/features/strategy/plan';

import { strategyReport } from '../e2e/strategy.ts';

import { act, fireEvent, openApp, screen, within } from './support/app';
import { press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { get, server } from './support/server';

// React Native's own test stand-in for pull-to-refresh drops the handler, so it could not be pulled.
jest.mock('react-native/Libraries/Components/RefreshControl/RefreshControl', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: (props: object) => createElement(View, { ...props, testID: 'pull-to-refresh' }),
  };
});

function answer(changes: object = {}, connections: object = {}) {
  const asked: string[] = [];
  server.use(
    get('/api/strategy', ({ request }) => {
      asked.push(new URL(request.url).search);
      const all = { ...strategyReport.connections, ...connections };
      return HttpResponse.json({ ...strategyReport, connections: all, ...changes });
    }),
  );
  return asked;
}

async function open(path = '/strategy') {
  savedItems.set('marginkite.session', 'tok-1');
  await openApp(path);
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-01-15T09:00:00Z') });
});

describe('strategy', () => {
  it('shows what is left, and what to do next', async () => {
    const asked = answer();
    await open('/business');
    await press('Strategy');

    expect(await screen.findByLabelText('Profit: Rs 61,000')).toBeOnTheScreen();
    expect(screen.getByText('About Rs 30,500 a month.')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Pause the campaigns that lose money, Ads, ≈ Rs 4,200, a month'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Ask for an advance where parcels come back, Returns'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Returns (fees + packaging): Rs 6,100')).toBeOnTheScreen();
    expect(asked).toEqual(['?days=60']);
  });

  it('opens advice of the same days, with its steps and numbers', async () => {
    const asked = answer();
    await open();
    await press('90 days');
    await press(/^Ask for an advance/);

    expect(await screen.findByText(/^More than a third of the parcels/)).toBeOnTheScreen();
    expect(screen.getByText('Orders to Quetta lose Rs 180 each on average.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Quetta, 14 orders, 57% returned')).toBeOnTheScreen();
    expect(screen.getByText(/take it as a hint/)).toBeOnTheScreen();
    expect(asked[0]).toBe('?days=60');
    expect(asked.at(-1)).toBe('?days=90');
    await press('Open Orders');
    expect(await screen.findByTestId('screen-title-orders')).toBeOnTheScreen();
  });

  it('shows the campaigns behind advice', async () => {
    answer();
    await open('/strategy/campaigns-pause');
    expect(
      await screen.findByLabelText('Worth about this much a month: Rs 4,200'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Lost on them: Rs 8,400, after product cost')).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        'Watches, retargeting, Rs 30,000 spent · 32 orders · Profit ROAS 0.72× · Rs 938 in ads an order · an order earns Rs 675, −Rs 8,400, Loss',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText('Open Meta Ads Manager')).toBeOnTheScreen();
  });

  it.each([
    ['https://business.facebook.com/adsmanager', 'Open Meta Ads Manager'],
    ['https://admin.shopify.com/store/phone-shop/orders', 'Open in browser'],
    ['https://facebook.com.example.com/ads', 'Open in browser'],
  ])('names a web link for where it leads: %s', async (href, label) => {
    const actions = [{ text: 'Have a look', href }];
    answer({ plays: [{ ...strategyReport.plays[0], actions }] });
    await open('/strategy/campaigns-pause');
    expect(await screen.findByText(label)).toBeOnTheScreen();
  });

  it.each([
    [
      { kind: 'products', rows: [{ title: 'Ring', orders: 1, returnRate: null, earns: -200 }] },
      'Ring, 1 order, −Rs 200, an order, before ads',
    ],
    [
      {
        kind: 'channels',
        rows: [
          {
            label: 'TikTok',
            orders: 9,
            returnRate: 0.1,
            profit: 900,
            paid: true,
            spendKnown: false,
          },
        ],
      },
      'TikTok, 9 orders · 10% returned, Rs 900, Before ads',
    ],
  ])('shows the rows behind advice: %j', async (table, row) => {
    answer({ plays: [{ ...strategyReport.plays[0], table }] });
    await open('/strategy/campaigns-pause');
    expect(await screen.findByLabelText(row)).toBeOnTheScreen();
  });

  it('keeps advice with one line of numbers it does not know', async () => {
    const evidence = [{ amount: 3 }, ...strategyReport.plays[0]!.evidence];
    answer({ plays: [{ ...strategyReport.plays[0], evidence }] });
    await open('/strategy/campaigns-pause');
    expect(await screen.findByLabelText(/^Lost on them: Rs 8,400/)).toBeOnTheScreen();
  });

  it('keeps advice whose table it does not know', async () => {
    const table = { kind: 'hours', rows: [{ hour: 9 }] };
    answer({ plays: [{ ...strategyReport.plays[0], table }] });
    await open('/strategy/campaigns-pause');
    expect(await screen.findByLabelText(/^Lost on them: Rs 8,400/)).toBeOnTheScreen();
  });

  it.each([
    ['WITH_ISSUES', /^Watches, retargeting, Rs 30,000/],
    ['CAMPAIGN_PAUSED', /^Watches, retargeting, Paused · Rs 30,000/],
    ['DISAPPROVED', /^Watches, retargeting, Paused · Rs 30,000/],
  ])('knows whether a campaign still spends: %s', async (status, row) => {
    const [play] = strategyReport.plays;
    const table = { kind: 'campaigns', rows: [{ ...play!.table.rows[0], status }] };
    answer({ plays: [{ ...play, table }] });
    await open('/strategy/campaigns-pause');
    expect(await screen.findByLabelText(row)).toBeOnTheScreen();
  });

  it('names no amount for advice that is worth none', async () => {
    const impact = { monthly: 0, text: 'what they lost a month, ads included' };
    answer({ plays: [{ ...strategyReport.plays[0], impact }] });
    await open();
    await press('Pause the campaigns that lose money, Ads');
    expect(await screen.findByText('What to do')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Worth about/)).not.toBeOnTheScreen();
  });

  it.each([
    [
      { connections: { ...strategyReport.connections, meta: 'error' } },
      /^Your campaigns could not/,
    ],
    [{ couriersSilent: ['TCS'] }, /^TCS did not answer/],
  ])('says what is missing, as a note and not an alarm: %j', async (changes, gap) => {
    answer(changes);
    await open();
    expect(await screen.findByText(gap)).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  });

  it('says so when advice no longer holds', async () => {
    answer({ plays: [] });
    await open('/strategy/campaigns-pause');
    expect(await screen.findByText('Nothing to do here any more')).toBeOnTheScreen();
    await press('Back to Strategy');
    expect(await screen.findByTestId('screen-title-strategy')).toBeOnTheScreen();
  });

  it('is calm when there is nothing to change', async () => {
    const headline = {
      ...strategyReport.headline,
      profit: null,
      profitMonth: null,
      afford: null,
      metaCpa: null,
      pending: 0,
    };
    answer({ plays: [], leaks: [], planner: null, headline });
    await open();
    expect(await screen.findByText(/^Nothing to change right now/)).toBeOnTheScreen();
    expect(screen.queryByText('Where the money went')).not.toBeOnTheScreen();
    expect(screen.queryByText('Try out a change')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('bottom-bar')).not.toBeOnTheScreen();
  });

  it('says on screen that the first read can take a while', async () => {
    server.use(
      get('/api/strategy', async () => {
        await new Promise((resolve) => setTimeout(resolve, 30_000));
        return HttpResponse.json(strategyReport);
      }),
    );
    await open();
    expect(
      await screen.findByText(/^The first read of your orders can take a minute/),
    ).toBeOnTheScreen();
    await act(() => jest.advanceTimersByTimeAsync(31_000));
    expect(await screen.findByLabelText('Profit: Rs 61,000')).toBeOnTheScreen();
  });

  it('says when it could not look back as far as asked', async () => {
    answer({ countedFrom: '2025-11-17' });
    await open();
    expect(await screen.findByText(/^Counted from Nov 17, 2025/)).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  });

  it.each([
    [{ orders: 'error' }, 'Your orders could not be read'],
    [{ postex: 'demo' }, 'No courier is connected'],
    [{ postex: 'error' }, 'Your parcels could not be read'],
    [{ adSpend: 'demo' }, 'Meta Ads is not connected'],
    [{ orders: 'demo' }, 'Shopify is not connected'],
  ])('gives no advice on figures it does not have: %j', async (connections, title) => {
    answer({}, connections);
    await open();
    expect(await screen.findByText(title)).toBeOnTheScreen();
    expect(screen.queryByText(/Rs/)).not.toBeOnTheScreen();
    expect(screen.queryByText('What to do next')).not.toBeOnTheScreen();
  });

  it('shows no ad figures billed in another currency without a rate', async () => {
    answer({ metaAccount: { currency: 'USD', fx: 1 } });
    await open();
    expect(await screen.findByText('Your ads are billed in USD')).toBeOnTheScreen();
    expect(screen.getByText(/^Set its exchange rate on the web dashboard/)).toBeOnTheScreen();
    expect(screen.queryByText('What to do next')).not.toBeOnTheScreen();
  });

  it.each([[{ currency: 'USD', fx: 280 }], [{ currency: 'PKR', fx: 1 }]])(
    'shows ad figures that are in the store currency: %j',
    async (metaAccount) => {
      answer({ metaAccount });
      await open();
      expect(await screen.findByLabelText('Profit: Rs 61,000')).toBeOnTheScreen();
    },
  );

  it.each([
    [{ orders: 'error' }, 'Your orders could not be read'],
    [{ postex: 'error' }, 'Your parcels could not be read'],
  ])('offers to read again what did not answer: %j', async (connections, title) => {
    answer({}, connections);
    await open();
    expect(await screen.findByText(title)).toBeOnTheScreen();
    const asked = answer();
    await press('Try again');
    expect(await screen.findByLabelText('Profit: Rs 61,000')).toBeOnTheScreen();
    // Past the server's cache, as pulling down does.
    expect(asked).toEqual(['?days=60&refresh=1']);
  });

  it('leaves ads out when their cost is not known', async () => {
    answer({ headline: { ...strategyReport.headline, spend: 0 }, leaks: [] }, { adSpend: 'error' });
    await open();
    expect(await screen.findByLabelText('Profit before ads: Rs 61,000')).toBeOnTheScreen();
    expect(screen.getByText(/^Ad spend is not known/)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Ad spend:/)).not.toBeOnTheScreen();
  });
});

describe('when strategy cannot be read', () => {
  it.each([
    ['the server breaks', () => HttpResponse.json({ error: 'Broken' }, { status: 500 })],
    ['the phone is offline', () => HttpResponse.error()],
  ])('says so, and reads again past the cache: %s', async (_, failure) => {
    server.use(get('/api/strategy', failure));
    await open();
    expect(await screen.findByText('Could not load strategy')).toBeOnTheScreen();
    expect(screen.queryByText(/Rs/)).not.toBeOnTheScreen();

    const asked = answer();
    await press('Try again');
    expect(await screen.findByLabelText('Profit: Rs 61,000')).toBeOnTheScreen();
    expect(asked).toEqual(['?days=60&refresh=1']);
  });

  it('gives the first read 90 seconds, then says it could not load', async () => {
    server.use(
      get('/api/strategy', async () => {
        await new Promise((resolve) => setTimeout(resolve, 120_000));
        return HttpResponse.json(strategyReport);
      }),
    );
    await open();
    await act(() => jest.advanceTimersByTimeAsync(85_000));
    expect(screen.queryByText('Could not load strategy')).not.toBeOnTheScreen();
    await act(() => jest.advanceTimersByTimeAsync(6_000));
    expect(await screen.findByText('Could not load strategy')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
  });

  it('can still be asked for other days', async () => {
    server.use(get('/api/strategy', () => HttpResponse.json({ error: 'Broken' }, { status: 500 })));
    await open();
    expect(await screen.findByText('Could not load strategy')).toBeOnTheScreen();

    const asked = answer();
    await press('90 days');
    expect(await screen.findByLabelText('Profit: Rs 61,000')).toBeOnTheScreen();
    expect(screen.getByText('Last 90 days')).toBeOnTheScreen();
    expect(asked).toEqual(['?days=90']);
  });

  it('asks the server for fresh figures when pulled', async () => {
    const asked = answer();
    await open();
    await screen.findByLabelText('Profit: Rs 61,000');
    await fireEvent(screen.getByTestId('pull-to-refresh'), 'refresh');
    await act(() => jest.advanceTimersByTimeAsync(10));
    expect(asked).toEqual(['?days=60', '?days=60&refresh=1']);
  });
});

describe('trying out a change', () => {
  it('starts from the profit the server tells', () => {
    // 100 orders × (0.8 × (2,500 × 0.6 − 250) − 0.2 × 300 − 420) − 21,500
    expect(profitOf(strategyReport.planner)).toBeCloseTo(strategyReport.headline.profitMonth);
  });

  it('shows what a change would do, and goes back', async () => {
    answer();
    await open();
    // The page's next step stays under the thumb.
    const bar = await screen.findByTestId('bottom-bar');
    expect(within(bar).getByRole('button', { name: 'Try out a change' })).toBeOnTheScreen();
    await press('Try out a change');
    expect(await screen.findByLabelText('Profit a month: Rs 30,500')).toBeOnTheScreen();
    expect(screen.getByText(/^This is how it is now/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Most an order can cost in ads: Rs 940')).toBeOnTheScreen();

    // 125 more an order: 100 × 0.8 × 125 × 0.6
    await press('Average order: more');
    expect(await screen.findByLabelText('Profit a month: Rs 36,500')).toBeOnTheScreen();
    expect(screen.getByText('+Rs 6,000 a month compared with now.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Average order: Rs 2,625, now Rs 2,500')).toBeOnTheScreen();

    await press('Back to how it is now');
    expect(await screen.findByLabelText('Profit a month: Rs 30,500')).toBeOnTheScreen();
  });

  it('compares single changes', async () => {
    answer();
    await open('/strategy/planner');
    expect(await screen.findByLabelText('Average order 10% higher: +Rs 12,000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ad cost per order 20% lower: +Rs 8,400')).toBeOnTheScreen();
    // 20 more orders, each leaving 940 less 420 in ads.
    expect(
      screen.getByLabelText('20% more orders at the same ad cost per order: +Rs 10,400'),
    ).toBeOnTheScreen();
  });

  it('compares more orders for a store without ads too', async () => {
    answer({ planner: { ...strategyReport.planner, adPerOrder: 0 } });
    await open('/strategy/planner');
    expect(
      await screen.findByLabelText('20% more orders at the same ad cost per order: +Rs 18,800'),
    ).toBeOnTheScreen();
  });

  it('comes back to exactly how it is, one press up and one down', async () => {
    answer({ planner: { ...strategyReport.planner, deliveryRate: 5 / 7 } });
    await open('/strategy/planner');
    await press('Parcels delivered: more');
    expect(await screen.findByText(/compared with now/)).toBeOnTheScreen();
    await press('Parcels delivered: less');
    expect(await screen.findByText(/^This is how it is now/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Parcels delivered: 71%')).toBeOnTheScreen();
  });

  it('never lowers a product cost that is already above the limit', async () => {
    answer({ planner: { ...strategyReport.planner, productCostPct: 0.95 } });
    await open('/strategy/planner');
    expect(await screen.findByLabelText('Product cost, of the price: 95%')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Product cost, of the price: more' })).toBeDisabled();
  });

  it('moves along when newer figures come', () => {
    const newer = { ...strategyReport.planner, orders: 200 };
    expect(planAfter(newer, {})).toEqual(newer);
    expect(planAfter(newer, { orders: 1 }).orders).toBe(210);
  });

  it('leaves ads out while their cost is not known', async () => {
    answer({ planner: { ...strategyReport.planner, adPerOrder: 0 } }, { adSpend: 'error' });
    await open('/strategy/planner');
    expect(await screen.findByLabelText(/^Profit a month, before ads:/)).toBeOnTheScreen();
    expect(screen.getByText(/^Ad spend is not known/)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Ad cost per order/)).not.toBeOnTheScreen();
  });

  it('takes useful steps for a store that has no ads yet', async () => {
    answer({ planner: { ...strategyReport.planner, adPerOrder: 0 } });
    await open('/strategy/planner');
    // A twentieth of the 940 an order can cost.
    await press('Ad cost per order: more');
    expect(await screen.findByLabelText('Ad cost per order: Rs 47, now Rs 0')).toBeOnTheScreen();
  });

  it('goes no further than all parcels, and no lower than none', async () => {
    answer({ planner: { ...strategyReport.planner, deliveryRate: 0.995, adPerOrder: 0 } });
    await open('/strategy/planner');
    await press('Parcels delivered: more');
    expect(await screen.findByLabelText(/^Parcels delivered: 100%/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Parcels delivered: more' })).toBeDisabled();
    expect(screen.getByLabelText('Ad cost per order: Rs 0')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Ad cost per order: less' })).toBeDisabled();
  });

  it('says so without enough orders', async () => {
    answer({ planner: null });
    await open('/strategy/planner');
    expect(await screen.findByText('Not enough orders yet')).toBeOnTheScreen();
    await press('Back to Strategy');
    expect(await screen.findByTestId('screen-title-strategy')).toBeOnTheScreen();
  });
});
