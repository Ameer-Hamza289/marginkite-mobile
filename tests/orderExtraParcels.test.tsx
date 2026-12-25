import { screen, waitFor } from './support/app';
import { action, answerQuestions, newOrder, open, press, store } from './support/orderActions';

const parcel = (tracking: string, group: string, status = 'Booked', courier = 'postex') => ({
  tracking,
  group,
  status,
  courier,
});
const couriers = [
  { id: 'postex', name: 'PostEx' },
  { id: 'tcs', name: 'TCS' },
];
const withParcels = (...parcels: ReturnType<typeof parcel>[]) => ({
  ...newOrder,
  stage: 'in_transit',
  confirmed: true,
  booked: true,
  fulfilled: true,
  tracking: 'PX-1',
  address: null,
  couriers,
  pxAll: parcels,
  toCancel: parcels.filter(({ group }) => ['unbooked', 'transit'].includes(group)),
});
const kept = parcel('PX-1', 'unbooked');
const extra = parcel('TCS-2', 'transit', 'In transit', 'tcs');
const twice = withParcels(kept, extra);
const once = withParcels(kept, parcel('TCS-2', 'cancelled', 'Cancelled', 'tcs'));

describe('an order with more parcels than it should have', () => {
  it('cancels the chosen parcel with its own courier and keeps the order', async () => {
    const asked = answerQuestions(true);
    const cancel = action('cancel-shipment', { ok: true }, 200, once);
    await open('/order/1042', twice, cancel.handler);
    expect(await screen.findByText('More than one parcel')).toBeOnTheScreen();
    expect(screen.getByLabelText('TCS: In transit')).toBeOnTheScreen();

    await press('Cancel parcel TCS-2');

    expect(await screen.findByText('Parcel TCS-2 is cancelled with TCS.')).toBeVisible();
    expect(cancel.sent).toEqual([{ tracking: 'TCS-2' }]);
    expect(asked[0]).toMatch(/Cancel parcel TCS-2\?/);
    expect(asked[0]).toMatch(/cancelled with TCS. This cannot be undone/);
    expect(asked[0]).toMatch(/#1042 stays open/);
    expect(asked[0]).toMatch(/If TCS-2 is the tracking number in Shopify, change it there/);
    expect(screen.queryByText('More than one parcel')).not.toBeOnTheScreen();
  });

  it('sends nothing when the person keeps the parcel', async () => {
    const asked = answerQuestions(false);
    const cancel = action('cancel-shipment', { ok: true });
    await open('/order/1042', twice, cancel.handler);

    await press('Cancel parcel PX-1');

    await waitFor(() => expect(asked).toHaveLength(1));
    expect(cancel.sent).toEqual([]);
  });

  it('stops when someone else cancelled the other parcel, so that one is left', async () => {
    answerQuestions(true);
    const cancel = action('cancel-shipment', { ok: true });
    await open('/order/1042', twice, cancel.handler);
    await screen.findByText('More than one parcel');
    store.order = once;

    await press('Cancel parcel PX-1');

    expect(await screen.findByText(/changed while you were looking: the parcels/)).toBeVisible();
    expect(cancel.sent).toEqual([]);
  });

  it('warns against cancelling the last one while the list still shows both', async () => {
    const asked = answerQuestions(true);
    const cancel = action('cancel-shipment', { ok: true });
    await open('/order/1042', twice, cancel.handler);
    await press('Cancel parcel TCS-2');
    expect(
      await screen.findByText(/TCS-2 is cancelled with TCS, but is still listed/),
    ).toBeVisible();

    await press('Cancel parcel PX-1');

    await waitFor(() => expect(asked).toHaveLength(2));
    expect(asked[1]).toMatch(/First check the last change.*Do not cancel another one/);
  });

  it('offers to cancel a parcel that is on its way after another was delivered', async () => {
    await open('/order/1042', withParcels(kept, parcel('PX-0', 'delivered')));

    expect(await screen.findByText('Cancel parcel PX-1')).toBeOnTheScreen();
  });

  it('does not offer to mark fulfilled while the courier has not listed the second one', async () => {
    const unlisted = { ...twice, stage: 'to_fulfill', fulfilled: false, pxAll: [kept] };
    await open('/order/1042', unlisted);

    expect(await screen.findByText(/has 2 parcels. Cancel the extra one first/)).toBeOnTheScreen();
    expect(screen.queryByText('Mark fulfilled')).not.toBeOnTheScreen();
  });

  it('says where to look when it is not known whether the parcel was cancelled', async () => {
    answerQuestions(true);
    const cancel = action('cancel-shipment', { error: 'TCS did not answer' }, 500);
    await open('/order/1042', twice, cancel.handler);

    await press('Cancel parcel TCS-2');

    expect(
      await screen.findByText(
        /had a problem\. Try again shortly\. Parcel TCS-2 may be cancelled already, or picked up. Ask TCS/,
      ),
    ).toBeVisible();
    expect(screen.getByText('More than one parcel')).toBeOnTheScreen();
  });

  it('cancels a parcel that a cancelled order still has', async () => {
    const asked = answerQuestions(true);
    const order = { ...newOrder.order, cancelled: true };
    const left = { ...withParcels(kept), stage: 'cancelled', order };
    const gone = { ...left, pxAll: [parcel('PX-1', 'cancelled')], toCancel: [] };
    const cancel = action('cancel-shipment', { ok: true }, 200, gone);
    await open('/order/1042', left, cancel.handler);
    expect(await screen.findByText(/order is cancelled, but this was not/)).toBeOnTheScreen();

    await press('Cancel parcel PX-1');

    expect(await screen.findByText('Parcel PX-1 is cancelled with PostEx.')).toBeVisible();
    expect(asked[0]).not.toMatch(/stays open|in Shopify/);
    expect(screen.queryByText('Still with the courier')).not.toBeOnTheScreen();
  });

  it.each([
    ['one parcel', withParcels(kept)],
    ['a second one that came back', withParcels(kept, parcel('PX-0', 'returned'))],
  ])('shows nothing for %s', async (_, order) => {
    await open('/order/1042', order);

    expect(await screen.findByText('Parcel')).toBeOnTheScreen();
    expect(screen.queryByText(/Cancel parcel/)).not.toBeOnTheScreen();
  });

  it('shows a parcel the courier does not list yet, without a status', async () => {
    await open('/order/1042', { ...twice, pxAll: [kept] });

    expect(await screen.findByLabelText('TCS: No status yet')).toBeOnTheScreen();
  });
});
