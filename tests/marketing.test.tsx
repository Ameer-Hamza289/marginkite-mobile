import { HttpResponse } from 'msw';
import { AccessibilityInfo, Linking } from 'react-native';

import { lightColors } from '@/shared/theme';

import { marketingReport } from '../e2e/reports.ts';

import { openApp, screen } from './support/app';
import { press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { get, quietBusiness, server } from './support/server';

const live = { status: 'live' };

function answer(connections: object = {}, changes: object = {}) {
  server.use(
    get('/api/dashboard', () =>
      HttpResponse.json({
        ...marketingReport,
        kpis: { ...marketingReport.kpis, spend: 42_000 },
        connections: { orders: live, postex: live, shopify: live, meta: live, ...connections },
        ...changes,
      }),
    ),
  );
}

async function open(path = '/marketing') {
  savedItems.set('marginkite.session', 'tok-1');
  await openApp(path);
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-01-15T09:00:00Z') });
});

it('shows what the ads cost and brought in', async () => {
  server.use(...quietBusiness);
  answer();
  await open('/business');
  await press('Marketing');

  expect(await screen.findByLabelText('Spent on ads: Rs 42,000')).toBeOnTheScreen();
  expect(screen.getByLabelText('Orders from Meta: 60 · Rs 150,000')).toBeOnTheScreen();
  expect(screen.getByLabelText('Sales per Rs 1 spent: 3.6 times')).toBeOnTheScreen();
  expect(screen.getByText('3.6×')).toBeOnTheScreen();
  expect(
    screen.getByLabelText(
      'Watches, retargeting, Running · Rs 15,000 spent · 16 orders, −Rs 4,200, Loss',
    ),
  ).toBeOnTheScreen();
  expect(screen.getByLabelText(/^Winter sale, Paused/)).toBeOnTheScreen();
  expect(screen.getByLabelText('Link clicks: 5,770 · 1.4%')).toBeOnTheScreen();
  expect(screen.getByLabelText('Delivered: 42 · 70%')).toBeOnTheScreen();
  expect(screen.getByLabelText('Direct / Unknown, 28 orders · 28%, Rs 70,000')).toBeOnTheScreen();
});

it('opens a campaign, over the same days', async () => {
  answer();
  await open();
  await press('7 days');
  await press(/^Eid gifts/);
  expect(await screen.findByLabelText('Profit, expected: Rs 13,400')).toBeOnTheScreen();
  expect(screen.getByText(/^Each Rs 1 spent on it brings back Rs 1\.6 after/)).toBeOnTheScreen();
  expect(screen.getByLabelText('Sales per Rs 1 spent: 4.0 times')).toBeOnTheScreen();
  expect(screen.getByLabelText('Viewers who clicked: 1.4%')).toBeOnTheScreen();
  expect(screen.getByText(/^The last 7 days\./)).toBeOnTheScreen();
});

it('claims no profit for orders whose ad is not known', async () => {
  answer();
  await open();
  const row = 'Meta ads (no campaign tag), Ad cost not known · 4 orders, Rs 10,000, Sales';
  expect(await screen.findByLabelText(row)).toBeOnTheScreen();
  expect(screen.getByText(/the others can look worse than they are/)).toBeOnTheScreen();
  await press(row);
  expect(await screen.findByLabelText('Spent: Not known')).toBeOnTheScreen();
  expect(screen.queryByText(/expected/)).not.toBeOnTheScreen();
});

it.each(['/marketing', '/marketing/c-eid'])(
  'warns that profits are too high without product costs: %s',
  async (path) => {
    answer({}, { kpis: { ...marketingReport.kpis, spend: 42_000, cogsPct: 0, cogsCoverage: 0 } });
    await open(path);
    expect(await screen.findByText(/no cost saved, so profits look higher/)).toBeOnTheScreen();
  },
);

it('opens a campaign whose tag holds a percent code', async () => {
  const [first] = marketingReport.campaigns;
  answer({}, { campaigns: [{ ...first, id: 'Eid%20Sale', name: 'Eid sale' }] });
  await open();
  await press(/^Eid sale/);
  expect(await screen.findByLabelText('Profit, expected: Rs 13,400')).toBeOnTheScreen();
});

it('tells a store without a courier to connect one', async () => {
  answer({ postex: { status: 'demo' } });
  await open();
  expect(await screen.findByText(/^Only sales are known\. Connect your courier/)).toBeOnTheScreen();
  expect(screen.queryByText(/did not answer/)).not.toBeOnTheScreen();
});

it('opens Ads Manager', async () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
  answer();
  await open();
  await press('Open Meta Ads Manager');
  expect(openURL).toHaveBeenCalledWith(marketingReport.links.adsManager);
});

it('offers no link that is not a web page', async () => {
  answer({}, { links: { adsManager: 'javascript:alert(1)' } });
  await open();
  expect(await screen.findByText('Campaigns')).toBeOnTheScreen();
  expect(screen.queryByText('Open Meta Ads Manager')).not.toBeOnTheScreen();
});

it.each([
  [{ status: 'live', partial: ['TCS'] }],
  [{ status: 'error', error: 'PostEx: HTTP 503' }],
  [{ status: 'demo' }],
])('says nothing of profit when parcels are not known: %j', async (postex) => {
  answer({ postex });
  await open();
  const row = /^Watches, retargeting, .* Rs 40,000, Sales, 2\.7×$/;
  expect(await screen.findByLabelText(row)).toBeOnTheScreen();
  expect(screen.queryByLabelText(/^Delivered/)).not.toBeOnTheScreen();
  await press(row);
  expect(await screen.findByLabelText('Cost of an order: Rs 938')).toBeOnTheScreen();
  expect(screen.queryByText(/expected/)).not.toBeOnTheScreen();
});

it.each([
  [{ meta: { status: 'demo' } }, {}, /^Connect Meta Ads/],
  [{ adSpend: { status: 'demo' } }, {}, /^MarginKite does not have your ad spend yet/],
  [{}, { metaAccount: { currency: 'USD', fx: 1 } }, /billed in USD\. Set its exchange rate/],
  [{}, { metaAccount: { currency: null, fx: 1 } }, /^Meta did not say which currency/],
])('shows only where orders came from without ad figures: %j %j', async (meta, changes, why) => {
  answer(meta, changes);
  await open();
  expect(await screen.findByText(why)).toBeOnTheScreen();
  expect(screen.getByText('Where orders came from')).toBeOnTheScreen();
  expect(screen.queryByText('Spent on ads')).not.toBeOnTheScreen();
  expect(screen.queryByText('Campaigns')).not.toBeOnTheScreen();
});

it.each([
  [{ meta: { status: 'error', error: 'Meta said 500' } }, 'Meta Ads did not answer'],
  [{ adSpend: { status: 'error', error: 'Timed out' } }, 'Your ad spend could not be read'],
])('says plainly what failed, and can ask again: %j', async (connections, title) => {
  answer(connections);
  await open();
  expect(await screen.findByText(title)).toBeOnTheScreen();
  expect(screen.queryByText(/said 500|Timed out/)).not.toBeOnTheScreen();
  expect(screen.queryByText('Spent on ads')).not.toBeOnTheScreen();
  expect(screen.getByText('Where orders came from')).toBeOnTheScreen();

  answer();
  await press('Try again');
  expect(await screen.findByLabelText('Spent on ads: Rs 42,000')).toBeOnTheScreen();
});

it('tells the owner to reconnect Meta when it no longer lets MarginKite in', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  answer({ meta: { status: 'error', error: 'Token expired' } });
  await open();
  expect(await screen.findByText('Meta Ads needs connecting again')).toBeOnTheScreen();
  expect(screen.getByText(/^Reconnect Meta Ads on the web dashboard/)).toBeOnTheScreen();
  expect(announce).toHaveBeenCalledWith(expect.stringMatching(/^Meta Ads needs connecting again/));
  expect(screen.queryByText('Try again')).not.toBeOnTheScreen();
  expect(screen.queryByText(/Token expired/)).not.toBeOnTheScreen();
});

it.each(['/marketing', '/marketing/c-watch'])(
  'takes a failed read of the orders for no loss: %s',
  async (path) => {
    answer({ orders: { status: 'error', error: 'Shopify said 500' } });
    await open(path);
    expect(await screen.findByText(/^Your orders could not be read/)).toBeOnTheScreen();
    expect(screen.queryByText(/Shopify said 500/)).not.toBeOnTheScreen();
    expect(screen.queryByText(/Rs/)).not.toBeOnTheScreen();
  },
);

it("names Meta's other statuses plainly, and none it does not know", async () => {
  const [first] = marketingReport.campaigns;
  const statuses = ['ARCHIVED', 'DELETED', 'WITH_ISSUES', 'SOMETHING_NEW'];
  const campaigns = statuses.map((status, index) => ({
    ...first,
    id: `c-${index}`,
    name: `Campaign ${index}`,
    status,
  }));
  answer({}, { campaigns });
  await open();
  expect(await screen.findByLabelText(/^Campaign 0, Stopped · /)).toBeOnTheScreen();
  expect(screen.getByLabelText(/^Campaign 1, Deleted · /)).toBeOnTheScreen();
  expect(screen.getByLabelText(/^Campaign 2, Has a problem · /)).toBeOnTheScreen();
  expect(screen.getByLabelText(/^Campaign 3, Rs 24,000 spent · /)).toBeOnTheScreen();
  expect(screen.queryByText(/Paused/)).not.toBeOnTheScreen();
});

it('does not show a profit as good news without product costs', async () => {
  answer({}, { kpis: { ...marketingReport.kpis, spend: 42_000, cogsPct: 0, cogsCoverage: 0 } });
  await open();
  expect(await screen.findByLabelText(/^Eid gifts, .* Rs 13,400, Profit$/)).toBeOnTheScreen();
  for (const note of screen.getAllByText('Profit')) {
    expect(note).toHaveStyle({ color: lightColors.textMuted });
  }
  expect(screen.getByText('Loss')).toHaveStyle({ color: lightColors.danger });
});

it('shows a profit as good news once every cost is known', async () => {
  answer();
  await open();
  expect(await screen.findByLabelText(/^Eid gifts, .* Rs 13,400, Profit$/)).toBeOnTheScreen();
  expect(screen.getAllByText('Profit')[0]).toHaveStyle({ color: lightColors.brand });
});

it('says so when nothing ran', async () => {
  const funnel = marketingReport.funnel.map((step) => ({ ...step, value: 0 }));
  answer({}, { campaigns: [], funnel, sources: [] });
  await open();
  expect(await screen.findByText('No campaign ran in these days.')).toBeOnTheScreen();
  expect(screen.queryByText('From ad to parcel')).not.toBeOnTheScreen();
  expect(screen.queryByText('Where orders came from')).not.toBeOnTheScreen();
});

it('says so when a campaign is not of these days', async () => {
  answer();
  await open('/marketing/c-gone?days=7');
  expect(await screen.findByText('Campaign not found')).toBeOnTheScreen();
  expect(screen.getByText('It neither ran nor sold in the last 7 days.')).toBeOnTheScreen();
});
