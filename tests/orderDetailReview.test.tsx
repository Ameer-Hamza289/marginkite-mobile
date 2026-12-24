import { HttpResponse } from 'msw';
import { Alert, Linking } from 'react-native';

import { fireEvent, openApp, screen, waitFor, within } from './support/app';
import { savedItems } from './support/secureStore';
import { get, orderDetail, reply, server } from './support/server';

// React Native's own test stand-in for pull-to-refresh drops the handler, so it could not be pulled.
jest.mock('react-native/Libraries/Components/RefreshControl/RefreshControl', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: (props: object) => createElement(View, { ...props, testID: 'pull-to-refresh' }),
  };
});

const detail = (changes: object = {}) =>
  get('/api/ops/orders/1042', reply({ ...orderDetail, ...changes }));

async function open(path: string, ...handlers: Parameters<typeof server.use>) {
  savedItems.set('marginkite.session', 'tok-1');
  server.use(...handlers, detail());
  await openApp(path);
}

describe('order screens stay behind the login', () => {
  it.each(['/order/1042', '/order/1042/tracking'])('asks for a login at %s', async (path) => {
    await openApp(path);

    expect(await screen.findByRole('button', { name: 'Log in' })).toBeOnTheScreen();
  });

  it('returns to login when the session ends on an open order', async () => {
    await open('/order/1042', get('/api/ops/orders/1042', reply({ error: 'x' }, 401)));

    expect(await screen.findByText(/session ended/)).toBeOnTheScreen();
  });
});

describe('an order is described truthfully', () => {
  it('says which order it is, its stage and when it was placed', async () => {
    await open('/order/1042');

    expect(await screen.findByText('#1042')).toBeOnTheScreen();
    const standing = screen.getByLabelText(/^In transit · placed Jan 15/);
    expect(within(standing).getByText('In transit')).toBeOnTheScreen();
    expect(within(standing).getByText(/^Placed Jan 15/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Total Rs 4,500')).toBeOnTheScreen();
  });

  it('says an order is cancelled and asks for no money', async () => {
    const order = { ...orderDetail.order, cancelled: true };
    await open('/order/1042', detail({ order, stage: 'cancelled' }));

    expect(await screen.findByLabelText(/^Cancelled · placed/)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Collect on delivery/)).not.toBeOnTheScreen();
  });

  it.each(['delivered', 'returned'])('asks nothing to be collected once %s', async (stage) => {
    await open('/order/1042', detail({ stage }));

    expect(await screen.findByLabelText('Unpaid in Shopify: Rs 4,000')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Collect on delivery/)).not.toBeOnTheScreen();
  });

  it("prefers the courier's live status over the list's", async () => {
    const trackingInfo = { status: 'Delivered', history: [] };
    await open('/order/1042', detail({ px: { status: 'Booked' }, trackingInfo }));

    expect(await screen.findByLabelText('PostEx: Delivered')).toBeOnTheScreen();
  });

  it('does not call an order unbooked when it was booked elsewhere', async () => {
    await open('/order/1042', detail({ tracking: null, booked: true }));

    expect(await screen.findByText('Booked, no tracking number')).toBeOnTheScreen();
  });

  it('gives only the reasons that add to a return risk', async () => {
    const reasons = [
      { text: 'Two returns before', points: 30 },
      { text: 'Took delivery 3 times', points: -20 },
    ];
    await open('/order/1042', detail({ risk: { level: 'high', reasons } }));

    expect(await screen.findByText('Two returns before')).toBeOnTheScreen();
    expect(screen.queryByText('Took delivery 3 times')).not.toBeOnTheScreen();
  });

  it('shows the loss of a cancelled order even without product costs', async () => {
    const economics = { ...orderDetail.economics, final: true, profit: -250, costMissing: true };
    await open('/order/1042', detail({ economics, stage: 'cancelled' }));

    expect(await screen.findByLabelText('Profit: Rs -250')).toBeOnTheScreen();
  });

  it('says so when the phone cannot open a link', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no app'));
    const alert = jest.spyOn(Alert, 'alert');
    await open('/order/1042');

    await fireEvent.press(await screen.findByRole('button', { name: 'WhatsApp' }));

    await waitFor(() => expect(alert).toHaveBeenCalledWith('Could not open', expect.any(String)));
  });
});

describe('courier scans', () => {
  it('lists the newest first', async () => {
    await open('/order/1042/tracking');
    await screen.findByText('Attempt Made: CNA');

    const scans = screen.getAllByText(/^(Booked|Attempt Made: CNA)$/);
    expect(scans.map((scan) => scan.props.children)).toEqual(['Attempt Made: CNA', 'Booked']);
  });

  it('can ask again after the courier did not answer', async () => {
    const trackingInfo = { error: 'PostEx timeout' };
    await open('/order/1042/tracking', detail({ trackingInfo }));
    await screen.findByText(/PostEx timeout/);
    server.use(detail());

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Attempt Made: CNA')).toBeOnTheScreen();
  });

  it('can be pulled to read again', async () => {
    let reads = 0;
    await open(
      '/order/1042/tracking',
      get('/api/ops/orders/1042', () => {
        reads += 1;
        return HttpResponse.json(orderDetail);
      }),
    );
    await screen.findByText('Attempt Made: CNA');

    await fireEvent(screen.getByTestId('pull-to-refresh'), 'refresh');

    await waitFor(() => expect(reads).toBe(2));
  });

  it('says when the courier is not connected', async () => {
    await open('/order/1042/tracking', detail({ trackingInfo: null }));

    expect(await screen.findByText(/courier is not connected/)).toBeOnTheScreen();
  });
});
