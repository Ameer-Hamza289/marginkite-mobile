import { AccessibilityInfo, ScrollView } from 'react-native';

import { act, fireEvent, screen, waitFor } from './support/app';
import {
  action,
  answerQuestions,
  button,
  newOrder,
  open,
  press,
  store,
  wrongCod,
} from './support/orderActions';

const type = async (label: string, text: string) =>
  fireEvent.changeText(await screen.findByLabelText(label), text);

/** The parcel collects 1,000 less than is unpaid, as if the customer had paid that already. */
const paidAhead = {
  ...wrongCod,
  px: { ...wrongCod.px, amount: 3000 },
  codFix: { ...wrongCod.codFix, parcel: 3000, due: 4000, paidAhead: 1000 },
};

describe('a form filled from an order that then changes', () => {
  it('does not record an advance someone else recorded before the form was read', async () => {
    answerQuestions(true);
    const advance = action('advance', { outstanding: 2000, codFix: null });
    await open('/order/1042', paidAhead, advance.handler);
    await button('Customer paid Rs 1,000 in advance');
    const order = { ...paidAhead.order, outstanding: 3000, advance: 1500 };
    store.order = { ...paidAhead, order, codFix: null };

    await press('Customer paid Rs 1,000 in advance');

    expect(await screen.findByText(/Different now:.*unpaid amount/)).toBeOnTheScreen();
    expect(await button('Record payment')).toBeDisabled();
    await press('Start again with the latest');
    // The prefilled 1,000 belonged to the old order.
    expect(await screen.findByLabelText('Unpaid: Rs 3,000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Amount received').props.value).toBe('');
    expect(advance.sent).toEqual([]);
  });

  it('does not put an old address over a newer one', async () => {
    const save = action('address', {});
    await open('/order/1042', newOrder, save.handler);
    await button('Change address');
    const address = { ...newOrder.order.address, address1: 'Flat 2, Clifton' };
    store.order = { ...newOrder, order: { ...newOrder.order, address } };

    await press('Change address');

    expect(await screen.findByText(/Different now:.*the address/)).toBeOnTheScreen();
    expect(await button('Save address')).toBeDisabled();
    await press('Start again with the latest');
    expect(await screen.findByDisplayValue('Flat 2, Clifton')).toBeOnTheScreen();
    expect(save.sent).toEqual([]);
  });
});

describe('the warning about an unknown outcome', () => {
  async function leaveAdvanceUnknown() {
    const confirmed = { ...newOrder, stage: 'to_book', confirmed: true };
    const confirm = action('confirm', { ok: true }, 200, confirmed);
    const advance = action('advance', { error: 'Shopify timed out' }, 500);
    answerQuestions(true);
    await open('/order/1042', newOrder, confirm.handler, advance.handler);
    await press('Confirm order');
    await screen.findByText('#1042 is confirmed.');
    await press('Record an advance');
    await type('Amount received', '500');
    await press('Record payment');
    await screen.findByText(/had a problem\. Try again shortly\. It may still have gone through/);
  }

  it('stays for as long as the order is open', async () => {
    await leaveAdvanceUnknown();

    await act(() => jest.advanceTimersByTimeAsync(20 * 60_000));

    expect(screen.getByText(/may still have gone through/)).toBeOnTheScreen();
  });

  it('is not wiped by starting another change and saying no', async () => {
    await leaveAdvanceUnknown();
    const asked = answerQuestions(false);
    await press('Record an advance');
    await type('Amount received', '500');

    await press('Record payment');

    await waitFor(() => expect(asked).toHaveLength(1));
    expect(screen.getByText(/may still have gone through/)).toBeOnTheScreen();
  });

  it('is repeated before the next change, until it is dismissed', async () => {
    await leaveAdvanceUnknown();
    const asked = answerQuestions(false);

    await press('Undo confirmation');
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatch(/First check the last change. MarginKite had a problem/);

    await press('Dismiss');
    await press('Record an advance');
    await type('Amount received', '500');
    await press('Record payment');
    await waitFor(() => expect(asked).toHaveLength(2));
    expect(asked[1]).not.toMatch(/last change/);
  });

  it('brings the page to the top, where it is', async () => {
    const scrollTo = jest.spyOn(
      ScrollView.prototype as unknown as { scrollTo: () => void },
      'scrollTo',
    );
    await leaveAdvanceUnknown();

    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: false });
  });

  it('goes when it is dismissed', async () => {
    await leaveAdvanceUnknown();

    await press('Dismiss');

    await waitFor(() =>
      expect(screen.queryByText(/may still have gone through/)).not.toBeOnTheScreen(),
    );
  });

  it('is read out once', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    await leaveAdvanceUnknown();

    const said = announce.mock.calls.filter(([text]) => /may still have gone/.test(text));
    expect(said).toHaveLength(1);
  });
});

describe('what the person is told before agreeing', () => {
  it('does not undo the confirmation of an order that was booked meanwhile', async () => {
    const undo = action('confirm', { ok: true });
    await open('/order/1042', { ...newOrder, stage: 'to_book', confirmed: true }, undo.handler);
    await button('Undo confirmation');
    store.order = { ...wrongCod, codFix: null };

    await press('Undo confirmation');

    expect(await screen.findByText(/changed.*the parcel/)).toBeOnTheScreen();
    expect(undo.sent).toEqual([]);
  });

  it('says a booked parcel keeps collecting its amount after an advance', async () => {
    const asked = answerQuestions(false);
    const booked = { ...wrongCod, order: newOrder.order, codFix: null };
    await open('/order/1042/advance', booked);
    await type('Amount received', '500');

    await press('Record payment');

    await waitFor(() => expect(asked[0]).toMatch(/PostEx.*keeps collecting Rs 4,500.*rebook/));
  });

  it('says when an advance makes the booked parcel right', async () => {
    const asked = answerQuestions(false);
    await open('/order/1042/advance', paidAhead);

    await press('Record payment');

    await waitFor(() => expect(asked[0]).toMatch(/already collects that/));
  });

  it('says to rebook only when the customer did not pay', async () => {
    const asked = answerQuestions(false);
    await open('/order/1042', paidAhead);
    expect(await screen.findByText(/Rebook only if they did not/)).toBeOnTheScreen();

    await press('Rebook to collect Rs 4,000');

    await waitFor(() => expect(asked[0]).toMatch(/only if.*did not pay Rs 1,000/));
  });

  it('cancels the parcel, instead of rebooking, where a new one means a new label', async () => {
    const asked = answerQuestions(true);
    const parcel = { tracking: 'PX-889', group: 'unbooked', courier: 'easypost' };
    const order = {
      ...wrongCod,
      codFix: { ...paidAhead.codFix, courier: 'easypost', courierName: 'EasyPost' },
      couriers: [{ id: 'easypost', name: 'EasyPost' }],
      pxAll: [parcel],
      toCancel: [parcel],
    };
    const cancel = action('cancel-shipment', { ok: true }, 200, { ...newOrder, stage: 'to_book' });
    await open('/order/1042', order, cancel.handler);
    expect(
      await screen.findByText(/label costs money again.*cancel this parcel/),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Rebook/ })).not.toBeOnTheScreen();

    await press('Cancel parcel PX-889');

    expect(
      await screen.findByText(/PX-889 is cancelled. EasyPost was asked to refund/),
    ).toBeOnTheScreen();
    expect(cancel.sent).toEqual([{ tracking: 'PX-889' }]);
    expect(asked[0]).toMatch(/only if the customer did not pay Rs 1,000/);
    expect(asked[0]).toMatch(/carrier can still refuse/);
    expect(asked[0]).toMatch(/#1042 stays open, and you can book it again/);
  });
});

describe('a money action the network sends twice by itself', () => {
  const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

  it('gives each advance an id of its own, so the server can do it once', async () => {
    answerQuestions(true);
    const advance = action('advance', { error: 'Shopify timed out' }, 500);
    await open('/order/1042', newOrder, advance.handler);
    for (const amount of ['500', '600']) {
      await press('Record an advance');
      await type('Amount received', amount);
      await press('Record payment');
      await waitFor(() => expect(screen.queryByLabelText('Amount received')).toBeNull());
    }

    const [first, second] = advance.requestIds;
    expect(first).toMatch(uuid);
    expect(second).toMatch(uuid);
    expect(second).not.toBe(first);
  });

  it('gives a rebooking an id', async () => {
    answerQuestions(true);
    const rebook = action('rebook', { tracking: 'PX-900', cod: 4000 });
    await open('/order/1042', wrongCod, rebook.handler);

    await press('Rebook to collect Rs 4,000');

    await waitFor(() => expect(rebook.requestIds).toEqual([expect.stringMatching(uuid)]));
  });
});
