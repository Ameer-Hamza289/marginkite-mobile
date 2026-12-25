import { HttpResponse } from 'msw';

import { profitOf } from '@/features/strategy/plan';

import { strategyReport } from '../e2e/strategy.ts';

import { openApp, screen } from './support/app';
import { press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { get, server } from './support/server';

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
    expect(
      screen.getByLabelText('Courier fees and packaging of returns: Rs 6,100'),
    ).toBeOnTheScreen();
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
    expect(screen.getByLabelText('Lost on them: Rs 8,400')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Watches, retargeting, Rs 30,000 spent · 32 orders, −Rs 8,400, Loss'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Open Meta Ads Manager')).toBeOnTheScreen();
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

  it('keeps advice whose table it does not know', async () => {
    const table = { kind: 'hours', rows: [{ hour: 9 }] };
    answer({ plays: [{ ...strategyReport.plays[0], table }] });
    await open('/strategy/campaigns-pause');
    expect(await screen.findByLabelText('Lost on them: Rs 8,400')).toBeOnTheScreen();
  });

  it('says so when advice no longer holds', async () => {
    answer({ plays: [] });
    await open('/strategy/campaigns-pause');
    expect(await screen.findByText('Nothing to do here any more')).toBeOnTheScreen();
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
  });

  it('says when it could not look back as far as asked', async () => {
    answer({ countedFrom: '2025-11-17' });
    await open();
    expect(await screen.findByText(/^Counted from Nov 17, 2025/)).toBeOnTheScreen();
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

  it('leaves ads out when their cost is not known', async () => {
    answer({ headline: { ...strategyReport.headline, spend: 0 } }, { adSpend: 'error' });
    await open();
    expect(await screen.findByLabelText('Profit before ads: Rs 61,000')).toBeOnTheScreen();
    expect(screen.getByText(/^Ad spend is not known/)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Ad spend:/)).not.toBeOnTheScreen();
  });
});

describe('trying out a change', () => {
  // 100 orders × (0.8 × (2,500 × 0.6 − 250) − 0.2 × 300 − 420) − 1,500
  const now = 50_500;

  it('counts as the server does', () => {
    expect(profitOf(strategyReport.planner)).toBeCloseTo(now);
  });

  it('shows what a change would do, and goes back', async () => {
    answer();
    await open();
    await press('Try out a change');
    expect(await screen.findByLabelText('Profit a month: Rs 50,500')).toBeOnTheScreen();
    expect(screen.getByText(/^This is how it is now/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Most an order can cost in ads: Rs 940')).toBeOnTheScreen();

    // 125 more an order: 100 × 0.8 × 125 × 0.6
    await press('Average order: more');
    expect(await screen.findByLabelText('Profit a month: Rs 56,500')).toBeOnTheScreen();
    expect(screen.getByText('+Rs 6,000 a month compared with now.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Average order: Rs 2,625, now Rs 2,500')).toBeOnTheScreen();

    await press('Back to how it is now');
    expect(await screen.findByLabelText('Profit a month: Rs 50,500')).toBeOnTheScreen();
  });

  it('compares single changes', async () => {
    answer();
    await open('/strategy/planner');
    expect(await screen.findByLabelText('Average order 10% higher: +Rs 12,000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ad cost per order 20% lower: +Rs 8,400')).toBeOnTheScreen();
  });

  it('goes no further than all parcels, and no lower than none', async () => {
    answer({ planner: { ...strategyReport.planner, deliveryRate: 0.995, adPerOrder: 0 } });
    await open('/strategy/planner');
    await press('Parcels delivered: more');
    expect(await screen.findByLabelText(/^Parcels delivered: 100%/)).toBeOnTheScreen();
    await press('Ad cost per order: less');
    expect(await screen.findByLabelText('Ad cost per order: Rs 0')).toBeOnTheScreen();
  });

  it('says so without enough orders', async () => {
    answer({ planner: null });
    await open('/strategy/planner');
    expect(await screen.findByText('Not enough orders yet')).toBeOnTheScreen();
  });
});
