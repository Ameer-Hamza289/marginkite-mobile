import { HttpResponse } from 'msw';

import { questions } from '@/shared/ui';

import { fireEvent, screen, waitFor } from './support/app';
import { bookReply, booked, toBook } from './support/booking';
import { labelOrder } from './support/label';
import { action, answerQuestions, newOrder, open, press, store } from './support/orderActions';
import { post } from './support/server';

const failed = {
  ...newOrder,
  stage: 'in_transit',
  confirmed: true,
  booked: true,
  fulfilled: true,
  tracking: 'PX-889',
  px: { status: 'Delivery Under Review', group: 'transit', amount: 4500 },
  address: null,
  attempt: {
    label: 'Customer not answering',
    at: '2026-01-17T06:00:00Z',
    latest: 'Delivery Under Review',
    count: 2,
    open: true,
    canAdvise: true,
    courier: 'postex',
    returnBy: '2026-01-19T06:00:00Z',
  },
};

const type = (label: string, text: string) => async () =>
  fireEvent.changeText(await screen.findByLabelText(label), text);
const choose = (label: string) => async () => press(label);

/** Each order action form: where it is, what it opens with, a field on it and a change to make. */
const forms = [
  {
    name: 'address',
    path: 'address',
    order: newOrder,
    field: 'City',
    change: type('City', 'Multan'),
  },
  {
    name: 'advance',
    path: 'advance',
    order: newOrder,
    field: 'Amount received',
    change: type('Amount received', '500'),
  },
  {
    name: 'payment method',
    path: 'advance',
    order: newOrder,
    field: 'Amount received',
    change: choose('Easypaisa'),
  },
  {
    name: 'cancel',
    path: 'cancel',
    order: newOrder,
    field: 'Note for your team (optional)',
    change: type('Note for your team (optional)', 'Asked twice'),
  },
  {
    name: 'cancel reason',
    path: 'cancel',
    order: newOrder,
    field: 'Note for your team (optional)',
    change: choose('Fake or fraud order'),
  },
  {
    name: 'deliver again',
    path: 'reattempt',
    order: failed,
    field: 'Note for the rider (optional)',
    change: type('Note for the rider (optional)', 'Call first'),
  },
  {
    name: 'tracking number',
    path: 'tracking-number',
    order: toBook,
    field: 'Tracking number',
    change: type('Tracking number', 'LE-775'),
  },
  {
    name: 'booking',
    path: 'book',
    order: toBook,
    field: 'Weight (kg)',
    change: type('Weight (kg)', '1.5'),
  },
  {
    name: 'label',
    path: 'book',
    order: labelOrder,
    field: 'Street address',
    change: type('Street address', '14 Oak Street'),
  },
];

const isAboutLeaving = (asked: string) => /^(Discard|Leave)/.test(asked);

describe('leaving an order action form', () => {
  it.each(forms)('asks before what was changed on the $name form is lost', async (form) => {
    const asked = answerQuestions(false);
    await open(`/order/1042/${form.path}`, form.order);
    await form.change();

    await press('Back');

    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatch(/^Discard your changes\?\nNothing has been sent yet/);
    expect(screen.getByLabelText(form.field)).toBeOnTheScreen();
  });

  it.each(forms)('leaves an unchanged $name form without asking', async (form) => {
    const asked = answerQuestions(true);
    await open(`/order/1042/${form.path}`, form.order);
    await screen.findByLabelText(form.field);

    await press('Back');

    await waitFor(() => expect(screen.queryByLabelText(form.field)).not.toBeOnTheScreen());
    expect(asked).toEqual([]);
  });

  it('leaves after the address was saved, without asking about leaving', async () => {
    const asked = answerQuestions(true);
    const save = action('address', { ok: true, check: { ok: true, reasons: [] } }, 200, newOrder);
    await open('/order/1042', newOrder, save.handler);
    await press('Change address');
    await type('City', 'Multan')();

    await press('Save address');

    expect(await screen.findByText('Address saved in Shopify.')).toBeOnTheScreen();
    expect(screen.queryByLabelText('City')).not.toBeOnTheScreen();
    expect(asked.filter(isAboutLeaving)).toEqual([]);
  });

  it('leaves after a booking, without asking about leaving', async () => {
    const asked = answerQuestions(true);
    const book = action('book', bookReply, 200, booked);
    await open('/order/1042', toBook, book.handler);
    await press('Book courier');
    await type('Weight (kg)', '1.5')();

    await press('Book with PostEx');

    expect(await screen.findByText(/Booked with PostEx: PX-1/)).toBeVisible();
    expect(screen.queryByLabelText('Weight (kg)')).not.toBeOnTheScreen();
    expect(asked.filter(isAboutLeaving)).toEqual([]);
  });

  it('stays with what was typed when the change was not made', async () => {
    const asked = answerQuestions(true);
    const save = action('address', {}, 200);
    await open('/order/1042/address', newOrder, save.handler);
    await type('City', 'Multan')();
    const address = { ...newOrder.order.address, address1: 'Flat 2, Clifton' };
    store.order = { ...newOrder, order: { ...newOrder.order, address } };

    await press('Save address');
    expect(await screen.findByText(/changed.*the address/)).toBeOnTheScreen();
    await press('Back');

    await waitFor(() => expect(asked.filter(isAboutLeaving)).toHaveLength(1));
  });
});

describe('leaving while a change is being sent', () => {
  /** Opens the address form and sends a change that is answered on command. */
  async function sendSlowly() {
    let finish = () => {};
    const waits = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const sent: unknown[] = [];
    const slow = post('/api/ops/orders/1042/address', async ({ request }) => {
      sent.push(await request.json());
      await waits;
      return HttpResponse.json({ ok: true, check: { ok: true, reasons: [] } });
    });
    await open('/order/1042/address', newOrder, slow);
    await type('City', 'Multan')();
    await press('Save address');
    await waitFor(() => expect(sent).toHaveLength(1));
    return finish;
  }

  it('asks first, and leaves after a yes', async () => {
    const asked = answerQuestions(true);
    const finish = await sendSlowly();

    await press('Back');

    await waitFor(() => expect(screen.queryByLabelText('City')).not.toBeOnTheScreen());
    expect(asked.filter(isAboutLeaving)).toEqual([
      expect.stringMatching(/^Leave while it is being sent\?\nIt goes on without this page/),
    ]);
    finish();
  });

  it('stays after a no, and then leaves once it was saved', async () => {
    const asked: string[] = [];
    jest.spyOn(questions, 'ask').mockImplementation(async ({ title }) => {
      asked.push(title);
      return !title.startsWith('Leave');
    });
    const finish = await sendSlowly();
    await press('Back');
    await waitFor(() => expect(asked).toContain('Leave while it is being sent?'));
    expect(screen.getByLabelText('City')).toBeOnTheScreen();

    finish();

    await waitFor(() => expect(screen.queryByLabelText('City')).not.toBeOnTheScreen());
    expect(asked.filter((title) => title.startsWith('Discard'))).toEqual([]);
  });
});
