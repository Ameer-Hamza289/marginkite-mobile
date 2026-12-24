import { screen } from './support/app';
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

const coupon = { kind: 'code', name: 'ADVANCE10', percent: 10, amount: null, took: 500 };
const withCoupon = {
  ...newOrder,
  order: { ...newOrder.order, total: 4500, shopifyTotal: 4500, discounts: [coupon] },
};
const without = {
  ...withCoupon,
  order: {
    ...withCoupon.order,
    total: 5000,
    outstanding: 5000,
    discounts: [{ ...coupon, removed: true }],
  },
};
const advanceCoupon = { name: 'ADVANCE10' };
const remove = 'Remove coupon ADVANCE10';
const putBack = 'Put coupon ADVANCE10 back';

const removal = (reply: object = {}, becomes: object = without) =>
  action('remove-coupon', { total: 5000, outstanding: 5000, codFix: null, ...reply }, 200, becomes);

describe('a coupon', () => {
  it('is taken off after saying what the customer then pays', async () => {
    const asked = answerQuestions(true);
    const removed = removal();
    await open('/order/1042', withCoupon, removed.handler);
    expect(await screen.findByLabelText('Coupon ADVANCE10: 10% off')).toBeOnTheScreen();

    await press(remove);

    expect(
      await screen.findByText(/ADVANCE10 is off #1042. Rs 5,000 left to collect/),
    ).toBeVisible();
    expect(asked[0]).toMatch(/Rs 5,000 instead of Rs 4,500.*Shopify keeps showing Rs 4,500/s);
    expect(removed.sent).toEqual([{ code: 'ADVANCE10' }]);
    expect(await screen.findByLabelText('Coupon ADVANCE10: Removed')).toBeOnTheScreen();
    expect(screen.getByText('Shopify still shows Rs 4,500.')).toBeOnTheScreen();
  });

  it('can be put back', async () => {
    const asked = answerQuestions(true);
    const back = removal({ total: 4500, outstanding: 4500 }, withCoupon);
    await open('/order/1042', without, back.handler);

    await press(putBack);

    expect(await screen.findByText(/ADVANCE10 is back on #1042. Rs 4,500 left/)).toBeVisible();
    expect(asked[0]).toMatch(/Rs 4,500 instead of Rs 5,000/);
    expect(back.sent).toEqual([{ code: 'ADVANCE10', undo: true }]);
  });

  it('stays when the person says no', async () => {
    answerQuestions(false);
    const removed = removal();
    await open('/order/1042', withCoupon, removed.handler);

    await press(remove);

    expect(await button(remove)).toBeEnabled();
    expect(removed.sent).toEqual([]);
  });

  it('is explained when it was for an advance that nobody paid', async () => {
    await open('/order/1042', { ...withCoupon, advanceCoupon });
    expect(await screen.findByText(/for paying in advance, and nothing is paid/)).toBeOnTheScreen();
  });

  it('is left alone while the customer seems to have paid in advance', async () => {
    const codFix = { ...wrongCod.codFix, paidAhead: 500 };
    const order = { ...wrongCod.order, discounts: [coupon] };
    await open('/order/1042', { ...wrongCod, order, codFix, advanceCoupon });

    expect(await screen.findByLabelText('Coupon ADVANCE10: 10% off')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: remove })).not.toBeOnTheScreen();
    expect(screen.queryByText(/nothing is paid/)).not.toBeOnTheScreen();
  });

  it('warns that removing it can start auto-booking', async () => {
    const asked = answerQuestions(false);
    await open('/order/1042', { ...withCoupon, stage: 'to_book', confirmed: true }, service(true));

    await press(remove);

    expect(await button(remove)).toBeEnabled();
    expect(asked[0]).toMatch(/Auto-booking is on/);
  });

  it('says that a booked parcel keeps its old amount', async () => {
    const asked = answerQuestions(true);
    const codFix = {
      parcel: 4500,
      due: 5000,
      tracking: 'PX-889',
      courier: 'postex',
      courierName: 'PostEx',
    };
    const booked = { ...wrongCod, codFix: null, order: withCoupon.order };
    await open(
      '/order/1042',
      booked,
      removal({ codFix }, { ...booked, order: without.order }).handler,
    );

    await press(remove);

    expect(await screen.findByText(/PostEx parcel still collects Rs 4,500/)).toBeVisible();
    expect(screen.getByText('Check this order')).toBeOnTheScreen();
    expect(asked[0]).toMatch(/keeps collecting Rs 4,500 until you rebook/);
  });

  it('is not removed twice when someone else just did it', async () => {
    answerQuestions(true);
    const removed = removal();
    await open('/order/1042', withCoupon, removed.handler);
    await button(remove);
    store.order = without;

    await press(remove);

    expect(await screen.findByText(/changed.*the coupons/)).toBeOnTheScreen();
    expect(removed.sent).toEqual([]);
  });

  it.each([
    ['took nothing off the items', { discounts: [{ ...coupon, took: 0 }] }, {}],
    ['is on a delivered order', {}, { stage: 'delivered' }],
    ['is on a cancelled order', { cancelled: true }, { stage: 'cancelled' }],
    ['is a sale of the store', { discounts: [{ ...coupon, kind: 'automatic', took: null }] }, {}],
  ])('cannot be removed when it %s', async (_, order, detail) => {
    await open('/order/1042', {
      ...withCoupon,
      ...detail,
      order: { ...withCoupon.order, ...order },
    });
    expect(await screen.findByLabelText(/ADVANCE10: 10% off/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: remove })).not.toBeOnTheScreen();
  });
});
