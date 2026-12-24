import { fireEvent, screen } from './support/app';
import { booked, notFulfilled, toBook } from './support/booking';
import {
  action,
  answerQuestions,
  button,
  newOrder,
  open,
  press,
  service,
  store,
} from './support/orderActions';

const form = '/order/1042/tracking-number';
const typeNumber = async (number: string) =>
  fireEvent.changeText(await screen.findByLabelText('Tracking number'), number);

const shipped = { ...toBook, stage: 'fulfilled', fulfilled: true, address: null, draft: null };
const couriers = [
  { id: 'postex', name: 'PostEx' },
  { id: 'tcs', name: 'TCS' },
];
const reply = { tracking: 'LE-775', trackUrl: 'https://example.com/LE-775' };

describe('an order shipped without MarginKite', () => {
  it('is marked fulfilled with the number on its label', async () => {
    const asked = answerQuestions(true);
    const fulfil = action('fulfill', reply, 200, shipped);
    await open('/order/1042', toBook, fulfil.handler, service(false, true));
    await press('Shipped another way');
    await typeNumber(' LE-775 ');

    await press('Mark fulfilled');

    expect(await screen.findByText(/marked fulfilled in Shopify with LE-775/)).toBeVisible();
    expect(asked[0]).toMatch(/LE-775.*No courier is booked.*messages the customer/s);
    expect(fulfil.sent).toEqual([{ tracking: 'LE-775' }]);
    expect(fulfil.requestIds[0]).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Shipped another way' })).not.toBeOnTheScreen();
  });

  it('asks for a number before anything is sent', async () => {
    const asked = answerQuestions(true);
    const fulfil = action('fulfill', reply);
    await open(form, toBook, fulfil.handler);

    await press('Mark fulfilled');

    expect(await screen.findByText('Enter the tracking number on the label')).toBeOnTheScreen();
    expect(asked).toEqual([]);
    expect(fulfil.sent).toEqual([]);
  });

  it('says so when the customer has not confirmed yet', async () => {
    const asked = answerQuestions(false);
    const fulfil = action('fulfill', reply);
    await open(form, newOrder, fulfil.handler);
    await typeNumber('LE-775');

    await press('Mark fulfilled');

    expect(await button('Mark fulfilled')).toBeEnabled();
    expect(asked[0]).toMatch(/has not confirmed this order/);
    expect(fulfil.sent).toEqual([]);
  });

  it('warns about a booking that may have gone through', async () => {
    const asked = answerQuestions(false);
    const at = '2026-01-17T06:00:00Z';
    await open(form, { ...toBook, unclearBooking: { at, courierName: 'TCS', reason: null } });
    await typeNumber('LE-775');

    await press('Mark fulfilled');

    expect(await button('Mark fulfilled')).toBeEnabled();
    expect(asked[0]).toMatch(/may already be booked with TCS/);
  });

  it('sends nothing when the order was booked meanwhile', async () => {
    answerQuestions(true);
    const fulfil = action('fulfill', reply);
    await open(form, toBook, fulfil.handler);
    await typeNumber('LE-775');
    store.order = booked;

    await press('Mark fulfilled');

    expect(await screen.findByText(/changed.*the stage/)).toBeOnTheScreen();
    expect(fulfil.sent).toEqual([]);
  });

  it('takes no number any more after starting again with an order booked meanwhile', async () => {
    answerQuestions(true);
    const fulfil = action('fulfill', reply);
    await open(form, toBook, fulfil.handler);
    await typeNumber('LE-775');
    store.order = notFulfilled;
    await press('Mark fulfilled');

    await press('Start again with the latest');

    expect(await screen.findByText('This order takes no tracking number now.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Mark fulfilled' })).not.toBeOnTheScreen();
    expect(fulfil.sent).toEqual([]);
  });

  it('keeps the number when Shopify refuses', async () => {
    answerQuestions(true);
    const refusal = { error: '#1042 has nothing left to fulfil in Shopify' };
    await open(form, toBook, action('fulfill', refusal, 400).handler);
    await typeNumber('LE-775');

    await press('Mark fulfilled');

    expect(await screen.findByText(/nothing left to fulfil/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Tracking number')).toHaveDisplayValue('LE-775');
  });

  it('says to check the order when the answer got lost', async () => {
    answerQuestions(true);
    const fulfil = action('fulfill', { error: 'Shopify did not answer' }, 500);
    await open(form, toBook, fulfil.handler);
    await typeNumber('LE-775');

    await press('Mark fulfilled');

    expect(await screen.findByText('Check this order')).toBeOnTheScreen();
    expect(fulfil.sent).toHaveLength(1);
  });

  it.each([
    ['is on its way', booked],
    [
      'had a parcel that was cancelled and that the courier does not list',
      { ...toBook, cancelledParcel: { tracking: 'PX-1' } },
    ],
    [
      'had a parcel that was cancelled',
      { ...toBook, pxAll: [{ tracking: 'PX-1', group: 'cancelled' }] },
    ],
    ['was booked before and is still fulfilled in Shopify', { ...toBook, fulfilled: true }],
  ])('is not offered when the order %s', async (_, order) => {
    await open('/order/1042', order);
    expect(await screen.findByText('Parcel')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Shipped another way' })).not.toBeOnTheScreen();
  });

  it('has no form for an order that needs no number', async () => {
    await open(form, booked);
    expect(await screen.findByText('This order takes no tracking number now.')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Tracking number')).not.toBeOnTheScreen();
  });
});

describe('booked, but Shopify has no tracking number', () => {
  it('takes the number when MarginKite does not know it', async () => {
    const asked = answerQuestions(true);
    const fulfil = action('fulfill', reply, 200, booked);
    await open('/order/1042', { ...notFulfilled, tracking: null }, fulfil.handler);
    await press('Add tracking number');
    await typeNumber('LE-775');

    await press('Mark fulfilled');

    expect(await screen.findByText(/marked fulfilled in Shopify with LE-775/)).toBeVisible();
    expect(asked[0]).not.toMatch(/No courier is booked/);
  });

  it('lets you choose when one of two parcels came back', async () => {
    const asked = answerQuestions(true);
    const pxAll = [
      { tracking: 'PX-1', status: 'Booked', group: 'unbooked' },
      { tracking: 'TCS-2', status: 'Returned', group: 'returned', courier: 'tcs' },
      { tracking: 'PX-3', status: 'Cancelled', group: 'cancelled' },
    ];
    const fulfil = action('fulfill', { ...reply, tracking: 'PX-1' }, 200, booked);
    await open('/order/1042', { ...notFulfilled, couriers, pxAll }, fulfil.handler);
    await press('Choose the parcel');
    expect(await button('TCS · TCS-2 · Returned')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /PX-3/ })).not.toBeOnTheScreen();

    await press('Mark fulfilled');
    expect(await screen.findByText('Choose one of the parcels first')).toBeOnTheScreen();
    await press('PostEx · PX-1 · Booked');
    await press('Mark fulfilled');

    expect(await screen.findByText(/marked fulfilled in Shopify with PX-1/)).toBeVisible();
    expect(asked).toHaveLength(1);
    expect(fulfil.sent).toEqual([{ tracking: 'PX-1' }]);
  });

  it('lets you go on when the courier does not cancel the extra parcel', async () => {
    const asked = answerQuestions(true);
    const pxAll = [
      { tracking: 'PX-1', status: 'In transit', group: 'transit' },
      { tracking: 'PX-2', status: 'In transit', group: 'transit' },
    ];
    const fulfil = action('fulfill', { ...reply, tracking: 'PX-2' }, 200, booked);
    await open('/order/1042', { ...notFulfilled, pxAll }, fulfil.handler);
    await press('Choose the parcel');
    await press('PostEx · PX-2 · In transit');

    await press('Mark fulfilled');

    expect(await screen.findByText(/marked fulfilled in Shopify with PX-2/)).toBeVisible();
    expect(asked[0]).toMatch(/Not cancelled by this: PX-1\./);
  });
});
