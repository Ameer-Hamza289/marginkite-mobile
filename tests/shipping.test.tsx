import { HttpResponse } from 'msw';
import { AccessibilityInfo } from 'react-native';

import { shippingReport } from '../e2e/reports.ts';

import { act, fireEvent, openApp, screen } from './support/app';
import { button, press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { get, me, quietBusiness, reply, server } from './support/server';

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
    server.use(...quietBusiness);
    answer();
    await open('/business');
    await press('Shipping');

    expect(
      await screen.findByLabelText('Cash from delivered parcels: Rs 183,500'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Returned: 17 parcels · 19%')).toBeOnTheScreen();
    expect(screen.getByLabelText('On the way: 6 parcels · Rs 21,000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Waiting for pickup: 2 parcels')).toBeOnTheScreen();
    expect(screen.getByText('96 parcels · 8 still open')).toBeOnTheScreen();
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

  it('passes on how provinces compare', async () => {
    const text = 'By province: Punjab earns Rs 700 per order (85% delivered), Sindh Rs 400.';
    const callouts = [{ tone: 'info', text }];
    answer({ scorecard: { ...shippingReport.scorecard, callouts } });
    await open();
    expect(await screen.findByText(text)).toBeOnTheScreen();
  });

  it('puts the codes of a courier in words', async () => {
    answer({
      statuses: [
        { status: 'OK', group: 'delivered', count: 3, amount: 0 },
        { status: '', group: 'transit', count: 2, amount: 0 },
        { status: 'HQ', count: 1, amount: 0 },
      ],
    });
    await open();
    expect(await screen.findByLabelText('Delivered, 3 parcels')).toBeOnTheScreen();
    expect(screen.getByLabelText('On the way, 2 parcels')).toBeOnTheScreen();
    expect(screen.getByLabelText('HQ, 1 parcel')).toBeOnTheScreen();
  });

  it.each([
    [{ cogsCoverage: 0 }, /^Your products have no cost saved, so profits look higher/],
    [{ cogsCoverage: 0.75 }, /^25% of what was delivered has no product cost saved/],
  ])('warns that profits are too high without product costs: %j', async (figures, warning) => {
    answer({ kpis: { ...shippingReport.kpis, ...figures } });
    await open();
    expect(await screen.findByText(warning)).toBeOnTheScreen();
  });

  it('takes a set share of the price for a cost', async () => {
    answer({ kpis: { ...shippingReport.kpis, cogsPct: 40, cogsCoverage: 0 } });
    await open();
    expect(await screen.findByText('Average fee')).toBeOnTheScreen();
    expect(screen.queryByText(/no cost saved/)).not.toBeOnTheScreen();
  });

  it('can go back to fewer days, and track, when many days fail', async () => {
    answer();
    server.use(
      get('/api/dashboard', ({ request }) =>
        request.url.includes('from=2025-11-17')
          ? HttpResponse.json({ error: 'Too much' }, { status: 400 })
          : undefined,
      ),
    );
    await open();
    await press('60 days');
    expect(await screen.findByText('Too much')).toBeOnTheScreen();
    expect(await button('Track a parcel')).toBeOnTheScreen();
    await press('30 days');
    expect(await screen.findByText('Last 30 days')).toBeOnTheScreen();
  });

  it('keeps the days in reach while other days take long', async () => {
    const asked = answer();
    server.use(
      get('/api/dashboard', ({ request }) =>
        request.url.includes('from=2025-11-17') ? new Promise<Response>(() => {}) : undefined,
      ),
    );
    await open();
    expect(await screen.findByText('Last 30 days')).toBeOnTheScreen();
    await press('60 days');
    expect(await screen.findByLabelText('Loading shipping')).toBeOnTheScreen();
    await press('7 days');
    expect(await screen.findByText('Last 7 days')).toBeOnTheScreen();
    expect(asked).toEqual(['2025-12-17 2026-01-15', '2026-01-09 2026-01-15']);
  });

  it('shows nothing of the sample store', async () => {
    answer({}, { orders: { status: 'demo' } });
    await open();
    expect(await screen.findByText('Shopify is not connected')).toBeOnTheScreen();
    expect(screen.queryByText(/Rs/)).not.toBeOnTheScreen();
  });

  it('shows no invented parcels without a courier', async () => {
    answer({}, { postex: { status: 'demo' } });
    await open();
    expect(await screen.findByText('No courier is connected')).toBeOnTheScreen();
    expect(screen.queryByText(/Rs/)).not.toBeOnTheScreen();
  });

  it.each([
    [{ postex: { status: 'error', error: 'PostEx: HTTP 503' } }, /^Your courier did not answer/],
    [{ orders: { status: 'error', error: 'Shopify said 500' } }, /^Your orders did not come/],
  ])('shows no zeros when a source failed, and can ask again: %j', async (connections, reason) => {
    answer({}, connections);
    await open();
    expect(await screen.findByText('Parcels could not be read')).toBeOnTheScreen();
    expect(screen.getByText(reason)).toBeOnTheScreen();
    expect(screen.queryByText(/HTTP 503|said 500/)).not.toBeOnTheScreen();
    expect(screen.queryByText(/Rs/)).not.toBeOnTheScreen();

    const asked = answer();
    await press('Try again');
    expect(await screen.findByText('Last 30 days')).toBeOnTheScreen();
    expect(asked).toEqual(['2025-12-17 2026-01-15']);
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

  it('asks again when the same number is searched again', async () => {
    let scans = 0;
    const names = { couriers: [{ id: 'postex', name: 'PostEx', connected: true, caps: {} }] };
    server.use(
      get('/api/me', reply({ ...me, ...names })),
      get('/api/couriers/track/:number', () => {
        scans += 1;
        if (scans > 2) return HttpResponse.json({ error: 'PostEx is down' }, { status: 500 });
        return HttpResponse.json({ status: `Scan ${scans}`, courier: 'postex' });
      }),
    );
    await open('/shipping/track');
    await screen.findByTestId('tracking-number');
    await type('PX-10001');
    await press('Track');
    expect(await screen.findByText('Scan 1')).toBeOnTheScreen();
    expect(screen.getByLabelText('Courier: PostEx')).toBeOnTheScreen();
    await press('Track');
    expect(await screen.findByText('Scan 2')).toBeOnTheScreen();
    await press('Track');
    expect(await screen.findByText(/PostEx is down/)).toBeOnTheScreen();
    // Old scans do not pass for the news, and the couriers are not asked over and over.
    expect(screen.queryByText('Scan 2')).not.toBeOnTheScreen();
    expect(scans).toBe(3);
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
    expect(await screen.findByText('The courier did not answer')).toBeOnTheScreen();
    expect(screen.getByText(/PostEx: HTTP 503/)).toBeOnTheScreen();
    isDown = false;
    await press('Try again');
    expect(await screen.findByText('Status unknown')).toBeOnTheScreen();
    expect(screen.getByText('No scans yet')).toBeOnTheScreen();
  });

  it('says plainly that no parcel has the number, and offers no retry that cannot help', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    let asked = 0;
    server.use(
      get('/api/couriers/track/:number', () => {
        asked += 1;
        return HttpResponse.json({ error: 'No parcel has this number' }, { status: 404 });
      }),
    );
    await open('/shipping/track');
    await screen.findByTestId('tracking-number');
    await type('PX-99999');
    await press('Track');
    expect(
      await screen.findByText('No parcel has this number. Check the label.'),
    ).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith('No parcel has this number. Check the label.');
    expect(screen.queryByText('Try again')).not.toBeOnTheScreen();
    expect(asked).toBe(1);
  });

  it('names the courier that answered, even one this app has no name for', async () => {
    server.use(
      get('/api/couriers/track/:number', () =>
        HttpResponse.json({ storeId: 's1', status: 'Delivered', courier: 'trax' }),
      ),
    );
    await open('/shipping/track');
    await screen.findByTestId('tracking-number');
    await type('TX-10001');
    await press('Track');
    expect(await screen.findByLabelText('Courier: trax')).toBeOnTheScreen();
  });

  it("shows no parcel that another store's courier found", async () => {
    server.use(
      get('/api/couriers/track/:number', () =>
        HttpResponse.json({ storeId: 's2', status: 'Delivered', city: 'Multan' }),
      ),
    );
    await open('/shipping/track');
    await screen.findByTestId('tracking-number');
    await type('PX-10001');
    await press('Track');
    expect(await screen.findByText(/open store changed/)).toBeOnTheScreen();
    expect(screen.queryByText('Delivered')).not.toBeOnTheScreen();
  });
});
