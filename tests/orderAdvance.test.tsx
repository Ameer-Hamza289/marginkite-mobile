import { fireEvent, screen, waitFor } from './support/app';
import {
  action,
  answerQuestions,
  button,
  newOrder,
  open,
  press,
  service,
  store,
  wrongCod,
} from './support/orderActions';

const type = async (amount: string) =>
  fireEvent.changeText(await screen.findByLabelText('Amount received'), amount);
const paid = { ...newOrder, order: { ...newOrder.order, outstanding: 4000, advance: 500 } };
const recorded = () => action('advance', { outstanding: 4000, codFix: null }, 200, paid);

describe('recording an advance', () => {
  it('states what will happen, records it and shows what is left', async () => {
    const asked = answerQuestions(true);
    const advance = recorded();
    await open('/order/1042', newOrder, advance.handler);

    await press('Record an advance');
    await type('500');
    await press('Easypaisa');
    await press('Record payment');

    expect(await screen.findByText(/Rs 500 recorded. Rs 4,000 left to collect/)).toBeVisible();
    expect(await screen.findByLabelText('Collect on delivery: Rs 4,000')).toBeOnTheScreen();
    expect(asked[0]).toMatch(/Rs 500.*Easypaisa.*Rs 4,000/s);
    expect(advance.sent).toEqual([{ amount: 500, method: 'Easypaisa' }]);
  });

  it.each(['', '0', '-5', 'abc', '1,50', '5000'])('refuses the amount "%s"', async (amount) => {
    const asked = answerQuestions(true);
    const advance = recorded();
    await open('/order/1042/advance', newOrder, advance.handler);
    await type(amount);

    await press('Record payment');

    expect(await screen.findByRole('alert')).toBeOnTheScreen();
    expect(asked).toEqual([]);
    expect(advance.sent).toEqual([]);
  });

  it('asks again when someone else recorded a payment meanwhile', async () => {
    answerQuestions(true);
    const advance = recorded();
    await open('/order/1042/advance', newOrder, advance.handler);
    await type('500');
    store.order = paid;

    await press('Record payment');

    expect(await screen.findByText(/changed.*unpaid amount/)).toBeOnTheScreen();
    expect(advance.sent).toEqual([]);
  });

  it('is not stopped by a courier that does not answer', async () => {
    answerQuestions(true);
    const advance = recorded();
    const pxAll = [{ tracking: 'PX-1', group: 'unbooked' }];
    await open('/order/1042/advance', { ...newOrder, pxAll }, advance.handler);
    await type('500');
    store.order = { ...newOrder, pxAll: [] };

    await press('Record payment');

    await waitFor(() => expect(advance.sent).toHaveLength(1));
  });

  it('sends nothing when the order cannot be read first', async () => {
    answerQuestions(true);
    const advance = recorded();
    await open('/order/1042/advance', newOrder, advance.handler);
    await type('500');
    store.order = { broken: true };

    await press('Record payment');

    expect(await screen.findByText(/Nothing was sent/)).toBeOnTheScreen();
    expect(advance.sent).toEqual([]);
    expect(await button('Record payment')).toBeDisabled();
  });

  it('warns not to repeat an advance whose outcome is unknown', async () => {
    answerQuestions(true);
    const advance = action('advance', { error: 'Shopify timed out' }, 500, paid);
    await open('/order/1042', newOrder, advance.handler);
    await press('Record an advance');
    await type('500');

    await press('Record payment');

    expect(await screen.findByText(/may still have gone through/)).toBeOnTheScreen();
    // Back on the order, showing what is true now rather than a form ready to send again.
    expect(await screen.findByLabelText('Collect on delivery: Rs 4,000')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Amount received')).not.toBeOnTheScreen();
    expect(advance.sent).toHaveLength(1);
  });

  it('says auto-booking may book a confirmed order once it is paid', async () => {
    const asked = answerQuestions(false);
    await open('/order/1042/advance', { ...newOrder, confirmed: true }, service(true));
    await type('500');

    await press('Record payment');

    await waitFor(() => expect(asked[0]).toMatch(/Auto-booking is on/));
  });

  it('points to the booked parcel that still collects the old amount', async () => {
    answerQuestions(true);
    const codFix = wrongCod.codFix;
    const booked = { ...wrongCod, order: newOrder.order, codFix: null };
    const advance = action('advance', { outstanding: 4000, codFix }, 200, wrongCod);
    await open('/order/1042', booked, advance.handler);
    await press('Record an advance');
    await type('500');

    await press('Record payment');

    expect(await screen.findByText(/PostEx parcel still collects Rs 4,500/)).toBeOnTheScreen();
    expect(await button('Rebook to collect Rs 4,000')).toBeOnTheScreen();
  });
});

describe('a parcel that collects the wrong amount', () => {
  it('is booked again after saying what that does', async () => {
    const asked = answerQuestions(true);
    const fixed = { ...wrongCod, codFix: null, tracking: 'PX-900' };
    const answer = { tracking: 'PX-900', cod: 4000, fulfilled: true, fulfillError: null };
    const rebook = action('rebook', answer, 200, fixed);
    await open('/order/1042', wrongCod, rebook.handler);

    await press('Rebook to collect Rs 4,000');

    expect(await screen.findByText(/PX-900.*Rs 4,000.*new label/)).toBeOnTheScreen();
    expect(asked[0]).toMatch(/PX-889.*cancelled.*Rs 4,000/s);
    expect(asked[0]).toMatch(
      /It goes to Ayesha Khan, 0300 1234567, House 12, Model Town, as saved in Shopify/,
    );
    expect(screen.queryByText(/will ask the customer for/)).not.toBeOnTheScreen();
  });

  it('says to look in the courier account when the new booking may have been lost', async () => {
    answerQuestions(true);
    const rebook = action('rebook', { error: 'PostEx did not answer' }, 500);
    await open('/order/1042', wrongCod, rebook.handler);

    await press('Rebook to collect Rs 4,000');

    expect(
      await screen.findByText(
        /had a problem\. Try again shortly\. Check the order and your PostEx account before/,
      ),
    ).toBeOnTheScreen();
  });

  it('says when Shopify did not get the new tracking number', async () => {
    answerQuestions(true);
    const answer = { tracking: 'PX-900', cod: 4000, fulfilled: false, fulfillError: 'No access' };
    await open('/order/1042', wrongCod, action('rebook', answer).handler);

    await press('Rebook to collect Rs 4,000');

    expect(await screen.findByText(/Shopify was not updated: No access/)).toBeOnTheScreen();
    expect(screen.getByText('Check this order')).toBeOnTheScreen();
  });

  it('does not rebook when the amount changed meanwhile', async () => {
    answerQuestions(true);
    const rebook = action('rebook', {});
    await open('/order/1042', wrongCod, rebook.handler);
    await button('Rebook to collect Rs 4,000');
    store.order = { ...wrongCod, codFix: { ...wrongCod.codFix, due: 3000 } };

    await press('Rebook to collect Rs 4,000');

    expect(await screen.findByText(/changed.*amount to collect/)).toBeOnTheScreen();
    expect(rebook.sent).toEqual([]);
  });

  it('offers the missing advance first when the parcel collects less than is unpaid', async () => {
    const codFix = { ...wrongCod.codFix, parcel: 3000, due: 4000, paidAhead: 1000 };
    await open('/order/1042', { ...wrongCod, codFix });

    await press('Customer paid Rs 1,000 in advance');

    expect(await screen.findByDisplayValue('1000')).toBeOnTheScreen();
  });
});
