import { Alert } from 'react-native';

import { fireEvent, screen, waitFor } from './support/app';
import { action, answerQuestions, newOrder, open, press, store } from './support/orderActions';

const parcel = (tracking: string, group: string) => ({ tracking, group, status: 'Booked' });
const booked = {
  ...newOrder,
  stage: 'in_transit',
  confirmed: true,
  booked: true,
  fulfilled: true,
  tracking: 'PX-1',
  pxAll: [parcel('PX-0', 'cancelled'), parcel('PX-1', 'unbooked')],
  address: null,
};
const cancelled = {
  ...newOrder,
  stage: 'cancelled',
  order: { ...newOrder.order, cancelled: true },
};
const accepted = { results: ['PostEx PX-1 cancelled', 'Shopify order cancelled'] };

describe('cancelling an order', () => {
  it('says that the parcel goes too, cancels, and shows the order as it is now', async () => {
    const asked = answerQuestions(true);
    const cancel = action('cancel', accepted, 200, cancelled);
    await open('/order/1042', booked, cancel.handler);
    await press('Cancel order');

    await press('Cancel #1042');

    expect(await screen.findByText(/PostEx PX-1 cancelled. Shopify order cancelled/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeOnTheScreen();
    expect(asked[0]).toMatch(/cannot be undone/);
    expect(asked[0]).toMatch(/Parcel PX-1 is cancelled with PostEx first/);
    expect(asked[0]).not.toMatch(/PX-0/);
    expect(asked[0]).toMatch(/Shopify is asked to put the items back/);
    expect(asked[0]).toMatch(/customer is not emailed/);
    expect(cancel.sent).toEqual([
      {
        reason: 'CUSTOMER',
        note: '',
        restock: true,
        notify: false,
        cancelPostex: true,
        parcels: ['PX-1'],
      },
    ]);
    expect(cancel.requestIds[0]).toBeTruthy();
  });

  it('sends the reason, note and choices made', async () => {
    const asked = answerQuestions(true);
    const cancel = action('cancel', { results: ['Shopify order cancelled'] }, 200, cancelled);
    await open('/order/1042/cancel', newOrder, cancel.handler);
    await press('Fake or fraud order');
    await fireEvent.changeText(screen.getByLabelText('Note for your team (optional)'), ' Prank ');
    await fireEvent(screen.getByLabelText('Put items back in stock'), 'valueChange', false);
    await fireEvent(screen.getByLabelText('Email the customer'), 'valueChange', true);

    await press('Cancel #1042');

    await waitFor(() =>
      expect(cancel.sent).toEqual([
        {
          reason: 'FRAUD',
          note: 'Prank',
          restock: false,
          notify: true,
          cancelPostex: true,
          parcels: [],
        },
      ]),
    );
    expect(asked[0]).toMatch(/Items do not go back into stock/);
    expect(asked[0]).toMatch(/customer is emailed/);
    expect(asked[0]).not.toMatch(/[Pp]arcel/);
  });

  it('does not offer "Cancel" as the way to keep the order', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    alert.mockClear();
    await open('/order/1042/cancel', newOrder);

    await press('Cancel #1042');

    await waitFor(() => expect(alert).toHaveBeenCalled());
    const buttons = alert.mock.calls[0]?.[2]?.map(({ text }) => text);
    expect(buttons).toEqual(['Keep order', 'Cancel order']);
  });

  it('says that money already paid is not sent back', async () => {
    const asked = answerQuestions(false);
    const paid = { ...newOrder.order, outstanding: 4000, advance: 500 };
    await open('/order/1042/cancel', { ...newOrder, order: paid });

    await press('Cancel #1042');

    await waitFor(() => expect(asked[0]).toMatch(/paid Rs 500.*not refunded/));
  });

  it('names a parcel the courier does not list when the server cancels it too', async () => {
    const asked = answerQuestions(false);
    const unlisted = { ...booked, pxAll: [], toCancel: [{ tracking: 'PX-1', courier: 'postex' }] };
    await open('/order/1042/cancel', unlisted);

    await press('Cancel #1042');

    await waitFor(() => expect(asked[0]).toMatch(/Parcel PX-1 is cancelled with PostEx first/));
  });

  it('warns about a parcel that may not be cancelled with the order', async () => {
    const asked = answerQuestions(true);
    const cancel = action('cancel', { results: ['Shopify order cancelled'] }, 200, cancelled);
    await open('/order/1042/cancel', { ...booked, pxAll: [] }, cancel.handler);

    await press('Cancel #1042');

    expect(await screen.findByText(/Parcel PX-1 was not cancelled.*Ask PostEx/)).toBeOnTheScreen();
    expect(asked[0]).toMatch(/Parcel PX-1 is not cancelled with the order/);
  });

  it('names each parcel with its own courier, and one that was left out', async () => {
    const asked = answerQuestions(true);
    const two = {
      ...booked,
      couriers: [
        { id: 'postex', name: 'PostEx' },
        { id: 'leopards', name: 'Leopards' },
      ],
      toCancel: [
        { tracking: 'PX-1', courier: 'postex' },
        { tracking: 'LE-2', courier: 'leopards' },
      ],
    };
    const cancel = action('cancel', accepted, 200, cancelled);
    await open('/order/1042/cancel', two, cancel.handler);

    await press('Cancel #1042');

    expect(await screen.findByText(/LE-2 was not cancelled. Ask Leopards/)).toBeOnTheScreen();
    expect(asked[0]).toMatch(
      /PX-1 is cancelled with PostEx first.*LE-2 is cancelled with Leopards/,
    );
  });

  it('asks to check a parcel that has no number', async () => {
    const asked = answerQuestions(true);
    const cancel = action('cancel', { results: ['Shopify order cancelled'] }, 200, cancelled);
    const numberless = { ...booked, tracking: null, pxAll: [], toCancel: [] };
    await open('/order/1042/cancel', numberless, cancel.handler);

    await press('Cancel #1042');

    expect(await screen.findByText(/The booked parcel was not cancelled/)).toBeOnTheScreen();
    expect(screen.getByText('Check this order')).toBeOnTheScreen();
    expect(asked[0]).toMatch(/The booked parcel is not cancelled with the order/);
  });

  it('says when Shopify has not finished', async () => {
    answerQuestions(true);
    const slow = { results: ['Shopify is still cancelling the order'], pending: true };
    await open('/order/1042/cancel', newOrder, action('cancel', slow).handler);

    await press('Cancel #1042');

    expect(await screen.findByText(/still cancelling.*do not book it meanwhile/)).toBeOnTheScreen();
    expect(screen.getByText('Check this order')).toBeOnTheScreen();
  });

  it('says nothing about a parcel that already came back', async () => {
    const asked = answerQuestions(true);
    const cancel = action('cancel', { results: ['Shopify order cancelled'] }, 200, cancelled);
    const px = { status: 'Returned', group: 'returned', amount: 4500 };
    const returned = { ...booked, stage: 'to_fulfill', px, toCancel: [] };
    await open('/order/1042/cancel', returned, cancel.handler);

    await press('Cancel #1042');

    expect(await screen.findByText('Shopify order cancelled.')).toBeOnTheScreen();
    expect(asked[0]).not.toMatch(/[Pp]arcel/);
  });

  it('is not offered when the parcel was delivered but Shopify does not know', async () => {
    const px = { status: 'Delivered', group: 'delivered', amount: 4500 };
    await open('/order/1042', { ...booked, stage: 'to_fulfill', px });
    await screen.findByText('Ayesha Khan');

    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeOnTheScreen();
  });

  it('sends nothing when a parcel was booked meanwhile', async () => {
    answerQuestions(true);
    const cancel = action('cancel', accepted);
    await open('/order/1042/cancel', newOrder, cancel.handler);
    await screen.findByRole('button', { name: 'Cancel #1042' });
    store.order = booked;

    await press('Cancel #1042');

    expect(await screen.findByText(/changed.*the parcel/)).toBeOnTheScreen();
    expect(cancel.sent).toEqual([]);
  });

  it('says to check both when it failed', async () => {
    answerQuestions(true);
    const cancel = action('cancel', { error: 'PostEx refused to cancel PX-1' }, 500);
    await open('/order/1042/cancel', booked, cancel.handler);

    await press('Cancel #1042');

    expect(await screen.findByText(/refused to cancel PX-1.*Check the parcel/)).toBeOnTheScreen();
  });

  it.each(['delivered', 'returned', 'fulfilled', 'cancelled'])(
    'is not offered once the order is %s',
    async (stage) => {
      await open('/order/1042', { ...booked, stage });
      await screen.findByText('Ayesha Khan');

      expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeOnTheScreen();
    },
  );
});
