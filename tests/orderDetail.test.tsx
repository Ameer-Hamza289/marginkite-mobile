import { HttpResponse } from 'msw';
import { Linking } from 'react-native';

import { fireEvent, openApp, screen } from './support/app';
import { savedItems } from './support/secureStore';
import { answerDashboard, get, orderDetail, reply, server } from './support/server';

const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
beforeEach(() => openURL.mockClear());

const detail = (changes: object = {}) =>
  get('/api/ops/orders/1042', reply({ ...orderDetail, ...changes }));

async function open(path: string, ...handlers: Parameters<typeof server.use>) {
  savedItems.set('marginkite.session', 'tok-1');
  // The first matching handler wins, so a test's own replies come before the default one.
  server.use(...handlers, detail());
  await openApp(path);
}
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));

describe('an order', () => {
  it('opens from the list and goes back', async () => {
    await open('/orders');

    await fireEvent.press(await screen.findByRole('button', { name: /^Order #1042/ }));
    expect(await screen.findByText('House 12, Model Town, Lahore, Punjab')).toBeOnTheScreen();
    await press('Back');

    expect(await screen.findByLabelText('Search orders')).toBeOnTheScreen();
  });

  it('shows the customer, items, money, risk, warnings, parcel and activity', async () => {
    await open('/order/1042');

    expect(await screen.findByText('Ayesha Khan')).toBeOnTheScreen();
    expect(screen.getByText('1× Pearl Watch (Gold)')).toBeOnTheScreen();
    expect(screen.getByLabelText('Order total: Rs 4,500')).toBeOnTheScreen();
    expect(screen.getByLabelText('Paid in advance: Rs 500')).toBeOnTheScreen();
    expect(screen.getByLabelText('Collect on delivery: Rs 4,000')).toBeOnTheScreen();
    expect(screen.getByLabelText('If delivered: Rs 1,800')).toBeOnTheScreen();
    expect(screen.getByLabelText('If returned: Rs -350')).toBeOnTheScreen();
    expect(screen.getByText(/Estimated: courier fees/)).toBeOnTheScreen();
    expect(screen.getByText('High return risk')).toBeOnTheScreen();
    expect(screen.getByText('Two returns before')).toBeOnTheScreen();
    expect(screen.getByText('Delivery failed: Customer not answering')).toBeOnTheScreen();
    expect(screen.getByLabelText('PostEx: Delivery Under Review')).toBeOnTheScreen();
    expect(screen.getByText('#1042 confirmed')).toBeOnTheScreen();
  });

  it.each([
    ['Call', 'tel:03001234567'],
    ['WhatsApp', 'https://wa.me/923001234567'],
  ])('lets you %s the customer', async (action, url) => {
    await open('/order/1042');

    await press(action);

    expect(openURL).toHaveBeenCalledWith(url);
  });

  it('shows the profit once it is final', async () => {
    const economics = { ...orderDetail.economics, final: true, profit: 1500, estimated: [] };
    await open('/order/1042', detail({ economics }));

    expect(await screen.findByLabelText('Profit: Rs 1,500')).toBeOnTheScreen();
    expect(screen.queryByText(/Estimated/)).not.toBeOnTheScreen();
  });

  it('shows no profit when product costs are missing, as it would be too high', async () => {
    const economics = { ...orderDetail.economics, costMissing: true };
    await open('/order/1042', detail({ economics }));

    expect(await screen.findByText(/Enter product costs on the web/)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^If delivered/)).not.toBeOnTheScreen();
  });

  it('copes with an order that has nothing optional', async () => {
    const order = { ...orderDetail.order, address: {}, lines: [], advance: 0 };
    const bare = { order, stage: 'to_confirm', flags: [], activity: [] };
    await open('/order/1042', get('/api/ops/orders/1042', reply(bare)));

    expect(await screen.findByText('No name')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Call' })).not.toBeOnTheScreen();
    expect(screen.getByText('Not booked with a courier')).toBeOnTheScreen();
  });

  it('shows every courier scan and opens the courier page', async () => {
    await open('/order/1042');

    await press('Courier scans');

    expect(await screen.findByText('Attempt Made: CNA')).toBeOnTheScreen();
    // A time without a zone is the courier's own; converting it would invent one.
    expect(screen.getByText('2026-01-15 14:03:11')).toBeOnTheScreen();
    expect(screen.getByText('Jan 17, 11:00 AM')).toBeOnTheScreen();
    await press('Open courier page');
    expect(openURL).toHaveBeenCalledWith(orderDetail.trackUrl);
  });

  it('says when the courier did not answer', async () => {
    await open('/order/1042/tracking', detail({ trackingInfo: { error: 'PostEx timeout' } }));

    expect(await screen.findByText(/PostEx timeout/)).toBeOnTheScreen();
  });

  it('never opens a courier link that is not https', async () => {
    await open('/order/1042/tracking', detail({ trackUrl: 'javascript:alert(1)' }));
    await screen.findByText('Attempt Made: CNA');

    expect(screen.queryByRole('button', { name: 'Open courier page' })).not.toBeOnTheScreen();
  });

  it('never asks for or shows a sample order', async () => {
    const source = { status: 'demo', error: null };
    const connections = { shopify: source, meta: source, postex: source };
    let asked = false;
    await open(
      '/order/1042',
      get('/api/dashboard', answerDashboard({ connections })),
      get('/api/ops/orders/1042', () => {
        asked = true;
        return HttpResponse.json(orderDetail);
      }),
    );

    expect(await screen.findByText('Shopify is not connected')).toBeOnTheScreen();
    expect(asked).toBe(false);
  });

  it('shows a failure with a retry', async () => {
    await open(
      '/order/1042',
      get('/api/ops/orders/1042', reply({ error: 'Shopify is slow' }, 500)),
    );

    expect(
      await screen.findByText('MarginKite had a problem. Try again shortly.'),
    ).toBeOnTheScreen();
    server.use(detail());
    await press('Try again');

    expect(await screen.findByText('Ayesha Khan')).toBeOnTheScreen();
  });

  it('does not send a made-up address to the server', async () => {
    await open('/order/..%2Fstores');

    expect(await screen.findByText('Order not found')).toBeOnTheScreen();
  });
});
