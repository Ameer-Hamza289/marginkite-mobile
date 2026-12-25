import { delay, HttpResponse } from 'msw';

import { act, fireEvent, screen, waitFor, within } from './support/app';
import { booked } from './support/booking';
import { boughtReply, labelDraft, labelOrder, prices } from './support/label';
import {
  action,
  answerQuestions,
  button,
  open,
  press,
  service,
  store,
} from './support/orderActions';
import { post } from './support/server';

const type = async (label: string, text: string) =>
  fireEvent.changeText(await screen.findByLabelText(label), text);

const openForm = (...handlers: Parameters<typeof open>[2][]) =>
  open('/order/1042/book', labelOrder, service(false, false), ...handlers);

const sentAddress = {
  courier: 'easypost',
  customerName: 'Dana Reed',
  customerPhone: '+15125550100',
  street1: '12 Oak Street',
  street2: 'Unit 4',
  cityName: 'Austin',
  state: 'TX',
  zip: '78701',
  country: 'US',
  bookingWeight: 0.5,
  items: 1,
  invoicePayment: 4500,
  invoiceCurrency: 'PKR',
};

describe('buying a shipping label', () => {
  it('shows the prices, states what is bought, and buys the one picked', async () => {
    const asked = answerQuestions(true);
    const quote = action('rates', prices);
    const buy = action('book', { ...boughtReply, service: 'UPS NextDay' }, 200, booked);
    await openForm(quote.handler, buy.handler);

    await press('See prices');
    expect(await button('Buy label for $7.42')).toBeOnTheScreen();
    expect(screen.getByText(/USPS Ground, \$7.42, 4 days/)).toBeOnTheScreen();
    expect(screen.getByText('Courier and price')).toBeOnTheScreen();
    expect(screen.getByText('DHL Parcel, $40.50')).toBeOnTheScreen();
    await press('UPS NextDay, $31, 1 day');
    await press('Buy label for $31');

    expect(await screen.findByText(/Label bought: UPS NextDay, EP-1/)).toBeVisible();
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatch(/Dana Reed, \+15125550100/);
    expect(asked[0]).toMatch(/12 Oak Street, Unit 4\nAustin, TX, 78701, US/);
    expect(asked[0]).toMatch(/UPS NextDay for \$31/);
    expect(asked[0]).toMatch(/UPS is asked to collect Rs 4,500 \(PKR\) from the customer/);
    expect(asked[0]).toMatch(/priced in USD: check that EasyPost collects in PKR/);
    expect(asked[0]).toMatch(/spends real money/);
    expect(quote.sent).toEqual([sentAddress]);
    expect(buy.sent).toEqual([{ ...sentAddress, rate: 'UPS|NextDay', maxPrice: 31 }]);
  });

  it('buys nothing when the person says no', async () => {
    const asked = answerQuestions(false);
    const buy = action('book', boughtReply);
    await openForm(action('rates', prices).handler, buy.handler);
    await press('See prices');
    await press('Buy label for $7.42');
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(buy.sent).toEqual([]);
  });

  it('asks for new prices once anything about the parcel changes', async () => {
    const quote = action('rates', prices);
    await openForm(quote.handler);
    await press('See prices');
    await button('Buy label for $7.42');

    await type('Weight (kg)', '2');

    expect(screen.queryByRole('button', { name: /Buy label/ })).not.toBeOnTheScreen();
    await press('See prices');
    await button('Buy label for $7.42');
    expect(quote.sent[1]).toMatchObject({ bookingWeight: 2 });
  });

  it('does not show prices for details that were changed while they were on their way', async () => {
    const quote = action('rates', prices);
    await openForm(quote.handler);
    await press('See prices');
    await type('Weight (kg)', '2');
    await act(() => jest.advanceTimersByTimeAsync(500));

    expect(await button('See prices')).toBeOnTheScreen();
    expect(screen.queryByText(/USPS Ground/)).not.toBeOnTheScreen();
  });

  it('says why there are no prices, and buys nothing', async () => {
    const error = 'EasyPost: no shipping prices for this address (USPS: Invalid zip)';
    await openForm(action('rates', { error }, 400).handler);
    await press('See prices');

    expect(await screen.findByText(error)).toBeOnTheScreen();
    expect(await button('See prices')).toBeEnabled();
  });

  it('checks the details before asking for prices', async () => {
    const quote = action('rates', prices);
    await openForm(quote.handler);
    await type('Street address', '');
    await type('Country (2 letters)', 'Texas');
    await type('Weight (kg)', '0');
    await press('See prices');

    expect(await screen.findByText(/To fix: Enter the street address/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Country (2 letters)').props.accessibilityHint).toMatch(/US/);
    expect(quote.sent).toEqual([]);
  });

  // The server takes an empty field for one that was not changed, and would print the old text.
  it.each(['Phone (optional)', 'Apartment, suite (optional)', 'State or province', 'Postal code'])(
    'does not let a filled "%s" be emptied, as the label would still have it',
    async (label) => {
      const quote = action('rates', prices);
      await openForm(quote.handler);
      await type(label, ' ');
      await press('See prices');

      expect(await screen.findByText(/To fix: .*cannot be emptied here/)).toBeOnTheScreen();
      expect(quote.sent).toEqual([]);
    },
  );

  it('leaves out what the order never had', async () => {
    const payload = { ...labelDraft.payload, customerPhone: '', street2: null, state: '', zip: '' };
    const quote = action('rates', prices);
    const order = { ...labelOrder, draft: { ...labelDraft, payload } };
    await open('/order/1042/book', order, service(false, false), quote.handler);
    await type('Country (2 letters)', 'gb');
    await press('See prices');
    await button('Buy label for $7.42');

    expect(quote.sent[0]).toMatchObject({ customerPhone: '', street2: '', zip: '', country: 'GB' });
  });

  it('collects nothing on a paid order', async () => {
    const asked = answerQuestions(false);
    const paid = { ...labelOrder, order: { ...labelOrder.order, outstanding: 0 } };
    const quote = action('rates', prices);
    await open('/order/1042/book', paid, service(false, false), quote.handler);
    await press('See prices');
    await press('Buy label for $7.42');

    await waitFor(() => expect(asked[0]).toMatch(/already paid. Nothing is collected/));
    expect(quote.sent[0]).toMatchObject({ invoicePayment: 0 });
  });

  it('says a label may have been bought when no answer came', async () => {
    answerQuestions(true);
    const lost = action('book', { error: 'EasyPost did not answer' }, 500);
    await openForm(action('rates', prices).handler, lost.handler);
    await press('See prices');
    await press('Buy label for $7.42');

    expect(await screen.findByText(/label may still have been bought/)).toBeOnTheScreen();
    expect(lost.sent).toHaveLength(1);
  });

  it('warns about an earlier try and tells the server which one was seen', async () => {
    const asked = answerQuestions(true);
    const at = '2026-12-24T08:00:00.000Z';
    const unclearBooking = { at, courierName: 'EasyPost', reason: 'timeout' };
    const buy = action('book', boughtReply);
    const order = { ...labelOrder, unclearBooking };
    await open('/order/1042/book', order, action('rates', prices).handler, buy.handler);
    await press('See prices');
    await press('Buy label for $7.42');

    await waitFor(() => expect(buy.sent[0]).toMatchObject({ afterUnclear: at }));
    expect(asked[0]).toMatch(/may already be booked with EasyPost/);
  });

  it('keeps the form and what was typed when the server refuses', async () => {
    answerQuestions(true);
    const refusal = { error: 'EasyPost: that shipping option is not offered any more.' };
    const quote = action('rates', prices);
    await openForm(quote.handler, action('book', refusal, 400).handler);
    await type('Weight (kg)', '2');
    await press('See prices');
    await press('Buy label for $7.42');

    expect(await screen.findByText(/not offered any more/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Weight (kg)')).toHaveDisplayValue('2');
    await press('See prices');
    await button('Buy label for $7.42');
    expect(quote.sent).toHaveLength(2);
  });

  it('gets new prices for the same parcel when asked', async () => {
    const quote = action('rates', prices);
    await openForm(quote.handler);
    await press('See prices');
    await press('Get new prices');
    await waitFor(() => expect(quote.sent).toHaveLength(2));
  });

  it('stops when the postal code of the order changed meanwhile', async () => {
    const buy = action('book', boughtReply);
    await openForm(action('rates', prices).handler, buy.handler);
    await press('See prices');
    await button('Buy label for $7.42');
    answerQuestions(true);
    const payload = { ...labelDraft.payload, zip: '99999' };
    store.order = { ...labelOrder, draft: { ...labelDraft, payload } };
    await press('Buy label for $7.42');

    expect(await screen.findByText(/changed.*the address for the label/)).toBeOnTheScreen();
    expect(buy.sent).toEqual([]);
  });

  it('keeps the next step under the thumb, and the prices in the page', async () => {
    await openForm(action('rates', prices).handler);
    const bar = () => within(screen.getByTestId('bottom-bar'));
    expect(await screen.findByTestId('bottom-bar')).toContainElement(await button('See prices'));

    await press('See prices');

    expect(await bar().findByRole('button', { name: 'Buy label for $7.42' })).toBeOnTheScreen();
    expect(bar().queryByText(/USPS Ground/)).not.toBeOnTheScreen();
    expect(screen.getByText(/USPS Ground/)).toBeOnTheScreen();
  });

  it('says so when no courier offers a price', async () => {
    const quote = action('rates', { ...prices, rates: [] });
    await openForm(quote.handler);
    await press('See prices');

    expect(await screen.findByText(/No courier offers a price for this address/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Buy label/ })).not.toBeOnTheScreen();
    await press('See prices');
    await waitFor(() => expect(quote.sent).toHaveLength(2));
  });

  it('offers no price to buy while new prices are on their way', async () => {
    let calls = 0;
    const slow = post('/api/ops/orders/1042/rates', async () => {
      calls += 1;
      if (calls > 1) await delay(1000);
      return HttpResponse.json(prices);
    });
    await openForm(slow);
    await press('See prices');
    await press('Get new prices');

    await waitFor(() => expect(calls).toBe(2));
    expect(screen.queryByRole('button', { name: /Buy label/ })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'See prices' })).toBeDisabled();
    await act(() => jest.advanceTimersByTimeAsync(1500));
    expect(await button('Buy label for $7.42')).toBeEnabled();
  });

  it('warns about nothing when the label is priced in the store currency', async () => {
    const asked = answerQuestions(false);
    const inRupees = prices.rates.map((rate) => ({ ...rate, currency: 'PKR', price: 2000 }));
    await openForm(action('rates', { ...prices, rates: inRupees }).handler);
    await press('See prices');
    await press('Buy label for Rs 2,000');

    await waitFor(() => expect(asked[0]).toMatch(/collect Rs 4,500 \(PKR\)/));
    expect(asked[0]).not.toMatch(/priced in/);
  });

  it('names the country of the code that was typed, and refuses a code no country has', async () => {
    const quote = action('rates', prices);
    await openForm(quote.handler);
    expect(await screen.findByText('United States')).toBeOnTheScreen();

    await type('Country (2 letters)', 'g');
    expect(screen.queryByText('United States')).not.toBeOnTheScreen();
    await type('Country (2 letters)', 'gb');
    expect(await screen.findByText('United Kingdom')).toBeOnTheScreen();
    await type('Country (2 letters)', 'XY');
    await press('See prices');

    await screen.findByText(/To fix: No country has the code XY/);
    expect(screen.getByLabelText('Country (2 letters)').props.accessibilityHint).toMatch(/US/);
    expect(quote.sent).toEqual([]);
  });

  it('is the form for EasyPost even when the server does not say it sells labels', async () => {
    const { rates, ...withoutWord } = labelDraft;
    expect(rates).toBe(true);
    await open('/order/1042/book', { ...labelOrder, draft: withoutWord }, service(false, false));

    expect(await button('See prices')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Book with/ })).not.toBeOnTheScreen();
  });

  it('opens from the order', async () => {
    await open('/order/1042', labelOrder);
    await press('Book courier');
    expect(await button('See prices')).toBeOnTheScreen();
  });
});
