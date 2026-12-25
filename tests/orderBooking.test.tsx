import { HttpResponse } from 'msw';

import { fireEvent, screen, waitFor } from './support/app';
import { booked, bookReply, cities, draft, notFulfilled, toBook } from './support/booking';
import {
  action,
  answerQuestions,
  button,
  open,
  press,
  service,
  store,
} from './support/orderActions';
import { labelDraft } from './support/label';
import { get, reply } from './support/server';

// React Native's own test stand-in for pull-to-refresh drops the handler, so it could not be pulled.
jest.mock('react-native/Libraries/Components/RefreshControl/RefreshControl', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: (props: object) => createElement(View, { ...props, testID: 'pull-to-refresh' }),
  };
});

const type = async (label: string, text: string) =>
  fireEvent.changeText(await screen.findByLabelText(label), text);
const withDraft = (changes: object) => ({ ...toBook, draft: { ...draft, ...changes } });

describe('booking a courier', () => {
  it('states everything that will happen, books, and shows the parcel', async () => {
    const asked = answerQuestions(true);
    const book = action('book', bookReply, 200, booked);
    await open('/order/1042', toBook, book.handler, service(false, true));

    await press('Book courier');
    await press('Book with PostEx');

    expect(await screen.findByText(/Booked with PostEx: PX-1, collecting Rs 4,500/)).toBeVisible();
    expect(await screen.findByLabelText('PostEx: Booked')).toBeOnTheScreen();
    expect(asked[0]).toMatch(/Ayesha Khan, 03001234567/);
    expect(asked[0]).toMatch(/House 12, Model Town, Punjab, Lahore/);
    expect(asked[0]).toMatch(/collect Rs 4,500.*0.5 kg.*1 piece/s);
    expect(asked[0]).toMatch(/real PostEx parcel/);
    expect(asked[0]).toMatch(/fulfilled in Shopify, which messages the customer/);
    expect(book.sent).toEqual([
      {
        courier: 'postex',
        cityName: 'Lahore',
        cityConfirmed: true,
        customerName: 'Ayesha Khan',
        customerPhone: '03001234567',
        deliveryAddress: 'House 12, Model Town, Punjab',
        invoicePayment: 4500,
        bookingWeight: 0.5,
        items: 1,
        transactionNotes: '',
      },
    ]);
  });

  it('says so when the store does not message customers, or when that is not known', async () => {
    const asked = answerQuestions(false);
    await open('/order/1042/book', toBook, service(false, false));
    await press('Book with PostEx');
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatch(/fulfilled in Shopify\./);
    expect(asked[0]).not.toMatch(/message/);
  });

  it('warns that the customer may be messaged when the setting cannot be read', async () => {
    const asked = answerQuestions(false);
    await open('/order/1042/book', toBook, get('/api/ops/service', reply({ error: 'x' }, 500)));

    await press('Book with PostEx');

    await waitFor(() => expect(asked[0]).toMatch(/may message the customer/));
  });

  it('sends what was corrected', async () => {
    answerQuestions(true);
    const book = action('book', bookReply, 200, booked);
    await open('/order/1042/book', toBook, book.handler);
    await type('Phone', '03217654321');
    await type('Weight (kg)', '1.5');
    await type('Pieces', '2');
    await type('Note for rider (optional)', 'Ring twice');

    await press('Book with PostEx');

    await waitFor(() => expect(book.sent).toHaveLength(1));
    expect(book.sent[0]).toMatchObject({
      customerPhone: '03217654321',
      bookingWeight: 1.5,
      items: 2,
      transactionNotes: 'Ring twice',
    });
  });

  it.each([
    ['Customer name', ' ', /customer's name/],
    ['Phone', '', /phone number/],
    ['Delivery address', 'Hs 1', /full address/],
    ['Weight (kg)', '0', /weight/],
    ['Weight (kg)', 'x', /weight/],
    ['Pieces', '1.5', /number of pieces/],
  ])('refuses %s "%s" before asking', async (label, text, problem) => {
    const asked = answerQuestions(true);
    await open('/order/1042/book', toBook);
    await type(label, text);

    await press('Book with PostEx');

    // At the field, and beside the button in case the field is out of sight.
    expect(await screen.findAllByText(problem)).toHaveLength(2);
    expect(asked).toEqual([]);
  });

  it('does not book when the order was booked meanwhile', async () => {
    answerQuestions(true);
    const book = action('book', bookReply);
    await open('/order/1042/book', toBook, book.handler);
    await button('Book with PostEx');
    store.order = booked;

    await press('Book with PostEx');

    expect(await screen.findByText(/changed.*the parcel/)).toBeOnTheScreen();
    expect(book.sent).toEqual([]);
  });

  it('keeps the form open when the courier refuses, as nothing was booked', async () => {
    answerQuestions(true);
    const book = action('book', { error: 'TCS accepts COD up to Rs 250,000' }, 400);
    await open('/order/1042/book', toBook, book.handler);
    await type('Phone', '03219999999');

    await press('Book with PostEx');

    expect(await screen.findByText(/TCS accepts COD up to/)).toBeOnTheScreen();
    expect(screen.queryByText(/may still have been booked/)).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Phone')).toHaveDisplayValue('03219999999');
  });

  it('shows what the courier cuts from the address and adds to the weight', async () => {
    const asked = answerQuestions(false);
    await open('/order/1042/book', withDraft({ limits: { address: 20, minWeight: 0.5, cod: 1 } }));
    await type('Weight (kg)', '0.3');

    await press('Book with PostEx');

    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatch(/only 20 characters.*The rider will see: House 12, Model Town$/m);
    expect(asked[0]).toMatch(/0.3 kg \(PostEx books it as 0.5 kg, its minimum\), 1 piece/);
  });

  it('works with a courier that has only one of the limits', async () => {
    const asked = answerQuestions(false);
    await open('/order/1042/book', withDraft({ limits: { minWeight: 1 } }));

    await press('Book with PostEx');

    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatch(/PostEx books it as 1 kg/);
    expect(asked[0]).not.toMatch(/characters/);
  });

  it('says nothing about limits the parcel stays within', async () => {
    const asked = answerQuestions(false);
    await open('/order/1042/book', withDraft({ limits: { address: 120, minWeight: 0.5 } }));

    await press('Book with PostEx');

    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).not.toMatch(/characters|minimum/);
  });

  it('says a failure may have booked a parcel, and shows the order as it is now', async () => {
    answerQuestions(true);
    const book = action('book', { error: 'PostEx timed out' }, 500, booked);
    await open('/order/1042/book', toBook, book.handler);

    await press('Book with PostEx');

    expect(await screen.findByText(/A parcel may still have been booked/)).toBeOnTheScreen();
    expect(await screen.findByLabelText('PostEx: Booked')).toBeOnTheScreen();
    expect(screen.getByText(/Look in your PostEx account before you book again/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Book courier' })).not.toBeOnTheScreen();
  });

  describe('after a try that got no clear answer', () => {
    const unclearBooking = {
      at: '2026-12-23T06:00:00.000Z',
      courierName: 'PostEx',
      reason: 'PostEx timed out',
    };

    it('warns first, and tells the server which try the person was told about', async () => {
      const asked = answerQuestions(true);
      const book = action('book', bookReply, 200, booked);
      await open('/order/1042/book', { ...toBook, unclearBooking }, book.handler);

      await press('Book with PostEx');

      await waitFor(() => expect(book.sent[0]).toMatchObject({ afterUnclear: unclearBooking.at }));
      expect(asked[0]).toMatch(
        /#1042 may already be booked with PostEx.*\(PostEx timed out\).*pay for two parcels/,
      );
    });

    it('warns when the server does not know what went wrong', async () => {
      const asked = answerQuestions(false);
      const stopped = { ...unclearBooking, reason: null };
      await open('/order/1042/book', { ...toBook, unclearBooking: stopped });

      await press('Book with PostEx');

      await waitFor(() => expect(asked[0]).toMatch(/no clear answer\. Look in your PostEx/));
    });

    it('stops when someone else tried while the form was open, and books once that was seen', async () => {
      const asked = answerQuestions(true);
      const book = action('book', bookReply, 200, booked);
      await open('/order/1042/book', toBook, book.handler);
      await screen.findByRole('button', { name: 'Book with PostEx' });
      store.order = { ...toBook, unclearBooking };

      await press('Book with PostEx');

      expect(
        await screen.findByText(/changed while you were looking: the last booking/),
      ).toBeVisible();
      expect(book.sent).toEqual([]);

      await press('Start again with the latest');
      await press('Book with PostEx');
      await waitFor(() => expect(book.sent[0]).toMatchObject({ afterUnclear: unclearBooking.at }));
      expect(asked[1]).toMatch(/may already be booked/);
    });

    it('still checks the order when it is pulled down while being checked', async () => {
      answerQuestions(true);
      const book = action('book', bookReply, 200, booked);
      let endCheck = () => {};
      const read = get('/api/ops/orders/1042', async () => {
        store.reads += 1;
        const answer = store.order as object;
        if (store.reads === 2) await new Promise<void>((resolve) => (endCheck = resolve));
        return HttpResponse.json(answer);
      });
      await open('/order/1042/book', toBook, book.handler, read);
      await screen.findByRole('button', { name: 'Book with PostEx' });
      store.order = { ...toBook, unclearBooking };

      await press('Book with PostEx');
      await waitFor(() => expect(store.reads).toBe(2));
      await fireEvent(screen.getByTestId('pull-to-refresh'), 'refresh');
      endCheck();

      expect(
        await screen.findByText(/changed while you were looking: the last booking/),
      ).toBeVisible();
      expect(book.sent).toEqual([]);
    });

    it('says it once on the phone that made the try', async () => {
      const asked = answerQuestions(true);
      const reply = { error: 'PostEx timed out' };
      const book = action('book', reply, 500, { ...toBook, unclearBooking });
      await open('/order/1042', toBook, book.handler);
      await press('Book courier');
      await press('Book with PostEx');
      await screen.findByText(/A parcel may still have been booked/);

      await press('Book courier');
      await press('Book with PostEx');

      await waitFor(() => expect(asked).toHaveLength(2));
      expect(asked[1]).toMatch(/may already be booked/);
      expect(asked[1]).not.toMatch(/First check the last change/);
    });
  });

  it('gives each booking an id, so one sent twice happens once', async () => {
    answerQuestions(true);
    const book = action('book', bookReply, 200, booked);
    await open('/order/1042/book', toBook, book.handler);

    await press('Book with PostEx');

    await waitFor(() => expect(book.requestIds).toEqual([expect.stringMatching(/.+/)]));
  });

  it("asks with the rider's note, and sends a cleared one empty", async () => {
    const asked = answerQuestions(true);
    const book = action('book', bookReply, 200, booked);
    const noted = withDraft({ payload: { ...draft.payload, transactionNotes: 'Call first' } });
    await open('/order/1042/book', noted, book.handler);
    store.order = noted;
    await type('Note for rider (optional)', '');

    await press('Book with PostEx');

    await waitFor(() => expect(book.sent[0]).toMatchObject({ transactionNotes: '' }));
    expect(asked[0]).not.toMatch(/Note for the rider/);
  });

  it('shows the note in the question, and that the customer has not confirmed', async () => {
    const asked = answerQuestions(false);
    const payload = { ...draft.payload, transactionNotes: 'Call first' };
    await open('/order/1042/book', { ...withDraft({ payload }), confirmed: false });

    await press('Book with PostEx');

    await waitFor(() => expect(asked[0]).toMatch(/not confirmed.*Note for the rider: Call first/s));
  });

  it('stops when the items changed while the form was open', async () => {
    answerQuestions(true);
    const book = action('book', bookReply);
    await open('/order/1042/book', toBook, book.handler);
    await button('Book with PostEx');
    const gift = { title: 'Gift box', variant: null, qty: 1, price: 0 };
    store.order = { ...toBook, order: { ...toBook.order, lines: [...toBook.order.lines, gift] } };

    await press('Book with PostEx');

    expect(await screen.findByText(/changed.*the items/)).toBeOnTheScreen();
    expect(book.sent).toEqual([]);
  });

  it('is offered only for an order that waits for a parcel', async () => {
    await open('/order/1042', booked);
    await screen.findByText('Ayesha Khan');

    expect(screen.queryByRole('button', { name: 'Book courier' })).not.toBeOnTheScreen();
  });

  it('points to the web when no courier is connected', async () => {
    await open('/order/1042', { ...toBook, couriers: [], draft: null });

    expect(await screen.findByText(/Connect a courier on the web/)).toBeOnTheScreen();
  });
});

describe('the city a courier delivers to', () => {
  const guessed = withDraft({
    issues: ['City guessed as Lahore, please confirm'],
    city: { city: 'Lahore', confidence: 'low', candidates: ['Lahore', 'Lala Musa'] },
  });

  it('is only for this parcel when the customer named a real city', async () => {
    const asked = answerQuestions(false);
    await open('/order/1042/book', toBook, cities());
    await type('Search PostEx cities', 'mul');

    await press('Multan');
    await press('Book with PostEx');

    await waitFor(() => expect(asked[0]).toMatch(/wrote "Lahore". This parcel goes to Multan\./));
    expect(asked[0]).not.toMatch(/Later/);
  });

  it('is confirmed in the question when it was a guess', async () => {
    const asked = answerQuestions(false);
    await open('/order/1042/book', guessed, cities());
    expect(await screen.findByText('City guessed as Lahore, please confirm')).toBeOnTheScreen();

    await press('Lala Musa');
    await press('Book with PostEx');

    await waitFor(() =>
      expect(asked[0]).toMatch(
        /wrote "Lahore".*goes to Lala Musa. Later PostEx orders for "Lahore"/,
      ),
    );
  });

  it('can be searched for', async () => {
    answerQuestions(true);
    const book = action('book', bookReply, 200, booked);
    await open('/order/1042/book', guessed, cities(), book.handler);
    await type('Search PostEx cities', 'mul');

    await press('Multan');
    await press('Book with PostEx');

    await waitFor(() => expect(book.sent[0]).toMatchObject({ cityName: 'Multan' }));
  });

  it('has to be picked when none matched', async () => {
    const asked = answerQuestions(true);
    const none = withDraft({
      city: { city: null, confidence: 'none', candidates: [] },
      payload: { ...draft.payload, cityName: '' },
    });
    await open('/order/1042/book', none);

    await press('Book with PostEx');

    expect(await screen.findByText('Pick the PostEx city')).toBeOnTheScreen();
    expect(asked).toEqual([]);
  });

  it('says when nothing matches and when the search fails', async () => {
    let broken = false;
    const search = get('/api/couriers/postex/cities', () =>
      broken
        ? HttpResponse.json({ error: 'PostEx is down' }, { status: 500 })
        : HttpResponse.json([]),
    );
    await open('/order/1042/book', toBook, search);
    await type('Search PostEx cities', 'zzz');
    expect(await screen.findByText('No PostEx city matches')).toBeOnTheScreen();

    broken = true;
    await type('Search PostEx cities', 'zzy');

    expect(await screen.findByText('PostEx is down')).toBeOnTheScreen();
  });
});

describe('choosing between couriers', () => {
  const couriers = [
    { id: 'postex', name: 'PostEx' },
    { id: 'tcs', name: 'TCS' },
    { id: 'easypost', name: 'EasyPost' },
  ];
  const tcs = { ...draft, courier: 'tcs', courierName: 'TCS' };
  /** The server prepares the booking for the courier asked for, else for its own choice. */
  const byCourier = (own: object, others: Record<string, object>) =>
    get('/api/ops/orders/1042', ({ request }) => {
      const asked = new URL(request.url).searchParams.get('courier') ?? '';
      return HttpResponse.json({ ...toBook, couriers, draft: others[asked] ?? own });
    });

  it('shows the recommendation and books with the courier picked', async () => {
    answerQuestions(true);
    const recommendation = { courier: 'tcs', reason: 'TCS delivers more here' };
    const book = action('book', { ...bookReply, courier: 'tcs', courierName: 'TCS' });
    const own = { ...draft, recommendation };
    await open('/order/1042/book', toBook, byCourier(own, { tcs }), book.handler);
    expect(await screen.findByText('Recommended: TCS. TCS delivers more here')).toBeOnTheScreen();

    await press('TCS');
    await press('Book with TCS');

    await waitFor(() => expect(book.sent[0]).toMatchObject({ courier: 'tcs' }));
  });

  it('keeps what was corrected when the courier changes', async () => {
    await open('/order/1042/book', toBook, byCourier(draft, { tcs }));
    await type('Phone', '03217654321');

    await press('TCS');
    await button('Book with TCS');

    expect(screen.getByLabelText('Phone')).toHaveDisplayValue('03217654321');
  });

  it('goes from buying a label to a courier with fixed prices, keeping the weight', async () => {
    await open('/order/1042/book', toBook, byCourier(labelDraft, { postex: draft }));
    await button('See prices');
    await type('Weight (kg)', '2');

    await press('PostEx');

    expect(await button('Book with PostEx')).toBeOnTheScreen();
    expect(screen.getByLabelText('Weight (kg)')).toHaveDisplayValue('2');
  });

  it('can try again when a booking could not be prepared', async () => {
    const failed = { courier: 'postex', error: 'PostEx did not answer' };
    await open('/order/1042/book', toBook, byCourier(failed, { postex: draft }));

    await press('Try again');

    expect(await button('Book with PostEx')).toBeOnTheScreen();
  });

  it("says when the store's own courier is not known", async () => {
    await open('/order/1042/book', toBook, byCourier({ error: 'No answer' }, { postex: draft }));

    expect(await screen.findByText(/own courier for this order is not known/)).toBeOnTheScreen();
  });

  it('says why a courier cannot take the order, and lets you pick another', async () => {
    const failed = { courier: 'postex', error: 'PostEx did not answer' };
    await open('/order/1042/book', toBook, byCourier(failed, { tcs }));
    expect(await screen.findByText('PostEx did not answer')).toBeOnTheScreen();

    await press('TCS');

    expect(await button('Book with TCS')).toBeOnTheScreen();
  });
});

describe('booked, but not fulfilled in Shopify', () => {
  it('is its own result, with a way to finish it', async () => {
    const asked = answerQuestions(true);
    const book = action(
      'book',
      { ...bookReply, fulfilled: false, fulfillError: 'No access' },
      200,
      notFulfilled,
    );
    const fulfil = action('fulfill', { tracking: 'PX-1' }, 200, booked);
    await open('/order/1042', toBook, book.handler, fulfil.handler, service(false, true));
    await press('Book courier');
    await press('Book with PostEx');
    expect(
      await screen.findByText(/PX-1.*did not mark the order fulfilled: No access/),
    ).toBeVisible();

    await press('Mark fulfilled');

    expect(await screen.findByText(/marked fulfilled in Shopify with PX-1/)).toBeOnTheScreen();
    expect(asked[1]).toMatch(/PX-1.*messages the customer/s);
    expect(fulfil.sent).toEqual([{}]);
    expect(screen.queryByRole('button', { name: 'Mark fulfilled' })).not.toBeOnTheScreen();
  });

  it('says Shopify has the old number when a cancelled parcel was booked again', async () => {
    const asked = answerQuestions(true);
    const again = { ...toBook, fulfilled: true };
    const failed = { ...bookReply, fulfilled: false, fulfillError: 'No access' };
    const book = action('book', failed, 200, booked);
    await open('/order/1042/book', again, book.handler);

    await press('Book with PostEx');

    expect(await screen.findByText(/still has the old tracking number: No access/)).toBeVisible();
    expect(asked[0]).toMatch(/Shopify gets the new tracking number/);
    expect(screen.queryByText(/Use "Mark fulfilled"/)).not.toBeOnTheScreen();
  });

  it('asks to cancel an extra parcel first', async () => {
    const pxAll = [
      { tracking: 'PX-1', group: 'unbooked' },
      { tracking: 'PX-2', group: 'transit' },
      { tracking: 'PX-3', group: 'cancelled' },
    ];
    await open('/order/1042', { ...notFulfilled, pxAll });

    expect(await screen.findByText(/2 parcels. Cancel the extra one first/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Mark fulfilled' })).not.toBeOnTheScreen();
  });
});
