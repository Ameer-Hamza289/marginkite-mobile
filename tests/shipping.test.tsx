import { HttpResponse } from 'msw';

import { shippingReport } from '../e2e/reports.ts';

import { act, fireEvent, openApp, screen } from './support/app';
import { button, press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { get, me, reply, server } from './support/server';

const live = { status: 'live' };
type Connection = { status: string; error?: string; partial?: string[] };
type Connections = { orders?: Connection; postex?: Connection };

function answer(changes: object = {}, connections: Connections = {}) {
  const asked: string[] = [];
  server.use(
    get('/api/dashboard', ({ request }) => {
      const query = new URL(request.url).searchParams;
      // Home asks for days of its own.
      if (query.has('from')) asked.push(`${query.get('from')} ${query.get('to')}`);
      const all = { orders: live, postex: live, shopify: live, meta: live, ...connections };
      return HttpResponse.json({ ...shippingReport, connections: all, ...changes });
    }),
  );
  return asked;
}

async function open(path = '/shipping') {
  savedItems.set('marginkite.session', 'tok-1');
  await openApp(path);
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-01-15T09:00:00Z') });
});

describe('shipping', () => {
  it('shows how the parcels turned out', async () => {
    answer();
    await open('/business');
    await press('Shipping');

    expect(
      await screen.findByLabelText('Cash from delivered parcels: Rs 183,500'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Returned: 17 parcels · 19%')).toBeOnTheScreen();
    expect(screen.getByLabelText('On the way: 8 parcels · Rs 21,000')).toBeOnTheScreen();
    expect(screen.getByText(/^Orders to Quetta lose Rs 180 each/)).toBeOnTheScreen();
    // It is about how the web page looks.
    expect(screen.queryByText(/greyed out/)).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Time to pay you: 6.2 days')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('En-Route to Karachi warehouse, 8 parcels, Rs 21,000'),
    ).toBeOnTheScreen();
  });

  it('compares places, and judges none by a few parcels', async () => {
    answer();
    await open();
    expect(
      await screen.findByLabelText('Quetta, 14 parcels, 57% returned, −Rs 180 each'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Sialkot, 4 parcels · too few to judge, 0% returned, Rs 810 each'),
    ).toBeOnTheScreen();

    await press('Provinces');
    expect(await screen.findByLabelText(/^Balochistan, 14 parcels/)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Quetta/)).not.toBeOnTheScreen();
  });

  it('names the courier of each place when there are several', async () => {
    const { scorecard } = shippingReport;
    const [first] = scorecard.couriers;
    const couriers = [first, { ...first, courier: 'tcs', enough: false, daysToPay: null }];
    answer({ scorecard: { ...scorecard, couriers } });
    const names = { couriers: [{ id: 'postex', name: 'PostEx', connected: true, caps: {} }] };
    server.use(get('/api/me', reply({ ...me, ...names })));
    await open();
    expect(await screen.findByLabelText(/^Lahore, PostEx · 48 parcels/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Time to pay you: Not known yet')).toBeOnTheScreen();
    expect(screen.getByText(/too few finished to judge/)).toBeOnTheScreen();
  });

  it('looks back as far as asked, by the days of the store', async () => {
    // Already the next day in Karachi.
    jest.setSystemTime(new Date('2026-01-15T20:00:00Z'));
    const asked = answer();
    await open();
    await press('7 days');
    expect(await button('7 days')).toBeSelected();
    expect(await screen.findByText('Last 7 days')).toBeOnTheScreen();
    expect(asked).toEqual(['2025-12-18 2026-01-16', '2026-01-10 2026-01-16']);
  });

  it('is calm about days without parcels', async () => {
    const kpis = { ...shippingReport.kpis, deliveredCount: 0, deliveryRate: null, deliveredAmt: 0 };
    const scorecard = { couriers: [], cities: [], regions: [], callouts: [] };
    answer({ kpis, scorecard, statuses: [] });
    await open();
    expect(await screen.findByLabelText('Delivered: 0 parcels')).toBeOnTheScreen();
    expect(screen.queryByText('Where parcels go')).not.toBeOnTheScreen();
    expect(screen.queryByText('What stands out')).not.toBeOnTheScreen();
  });

  it('shows no invented parcels without a courier', async () => {
    answer({}, { postex: { status: 'demo' } });
    await open();
    expect(await screen.findByText('No courier is connected')).toBeOnTheScreen();
    expect(screen.queryByText(/Rs/)).not.toBeOnTheScreen();
  });

  it.each([
    [{ postex: { status: 'error', error: 'PostEx: HTTP 503' } }, /PostEx: HTTP 503/],
    [{ orders: { status: 'error', error: 'Shopify said 500' } }, /Shopify said 500/],
  ])('shows no zeros when a source failed: %j', async (connections, reason) => {
    answer({}, connections);
    await open();
    expect(await screen.findByText(reason)).toBeOnTheScreen();
    expect(screen.queryByText(/Rs/)).not.toBeOnTheScreen();
  });

  it('says which courier is missing', async () => {
    answer({}, { postex: { status: 'live', partial: ['TCS'] } });
    await open();
    expect(await screen.findByText(/^TCS did not answer/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Courier fees: Rs 21,560')).toBeOnTheScreen();
  });
});

describe('tracking a parcel', () => {
  const type = (number: string) =>
    act(() => fireEvent.changeText(screen.getByTestId('tracking-number'), number));

  it('shows its scans, the newest first', async () => {
    const history = [
      { message: 'Picked up', at: '2026-01-12T10:05:00+05:00' },
      { message: 'Arrived in Lahore', at: null },
    ];
    const asked: string[] = [];
    server.use(
      get('/api/couriers/track/:number', ({ params }) => {
        asked.push(String(params.number));
        return HttpResponse.json({ status: 'En-Route', city: 'Lahore', amount: 2500, history });
      }),
    );
    await open('/shipping/track');
    await screen.findByTestId('tracking-number');
    await type(' PX-10001 ');
    await press('Track');

    expect(await screen.findByText('En-Route')).toBeOnTheScreen();
    expect(screen.getByLabelText('Cash on delivery: Rs 2,500')).toBeOnTheScreen();
    expect(screen.getByText('Time unknown')).toBeOnTheScreen();
    const texts = screen.getAllByText(/^(Picked up|Arrived in Lahore)$/);
    expect(texts[0]).toHaveTextContent('Arrived in Lahore');
    expect(asked).toEqual(['PX-10001']);
  });

  it('asks no courier about what is no tracking number', async () => {
    await open('/shipping/track');
    await screen.findByTestId('tracking-number');
    await type('12/3');
    await press('Track');
    expect(await screen.findByText('Type the number as it is on the label')).toBeOnTheScreen();
  });

  it('says what the courier said, and can ask again', async () => {
    let isDown = true;
    server.use(
      get('/api/couriers/track/:number', () =>
        isDown
          ? HttpResponse.json({ error: 'PostEx: HTTP 503' }, { status: 500 })
          : HttpResponse.json({ status: null, history: [] }),
      ),
    );
    await open('/shipping/track');
    await screen.findByTestId('tracking-number');
    await type('PX-10001');
    await press('Track');
    expect(await screen.findByText(/PostEx: HTTP 503/)).toBeOnTheScreen();
    isDown = false;
    await press('Try again');
    expect(await screen.findByText('Status unknown')).toBeOnTheScreen();
    expect(screen.getByText('No scans yet')).toBeOnTheScreen();
  });
});
