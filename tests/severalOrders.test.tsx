import { HttpResponse, type JsonBodyType } from 'msw';

import { type Question, questions } from '@/shared/ui';

import { act, fireEvent, openApp, screen, waitFor } from './support/app';
import { newOrder } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { get, order, post, reply, server } from './support/server';

const orderNamed = (number: number, more: object = {}) => ({
  ...order,
  gid: `gid://shopify/Order/${number}`,
  name: `#${number}`,
  customer: `Customer ${number}`,
  stage: 'to_book',
  ...more,
});
const three = [orderNamed(1), orderNamed(2), orderNamed(3)];
const page = '/several-orders?stage=to_book';

type Answer = () => Response | Promise<Response>;
const answer =
  (body: JsonBodyType, status = 200): Answer =>
  () =>
    HttpResponse.json(body, { status });
const bookedAs = (tracking: string) =>
  answer({ tracking, courierName: 'PostEx', fulfilled: true, fulfillError: null });

/** Answers one action for each order, and notes which orders were asked for and with what. */
function actionFor(name: string, answers: Record<string, Answer>) {
  const calls: { id: string; body: unknown; requestId: string | null }[] = [];
  const handler = post(`/api/ops/orders/:id/${name}`, async ({ request, params }) => {
    const id = String(params.id);
    const requestId = request.headers.get('Idempotency-Key');
    calls.push({ id, body: await request.json(), requestId });
    return (answers[id] ?? answer({ error: 'Unexpected' }, 400))();
  });
  return { calls, asked: () => calls.map(({ id }) => id), handler };
}

const service = (autoBook = false, notifyCustomer = false) =>
  get('/api/ops/service', reply({ autoBook, settings: { notifyCustomer } }));

async function openWith(path: string, rows: object[], ...handlers: Parameters<typeof server.use>) {
  savedItems.set('marginkite.session', 'tok-1');
  server.use(...handlers, get('/api/ops/orders', reply({ rows })), service());
  await openApp(path);
}

function answerQuestion(yes: boolean) {
  const asked: Question[] = [];
  jest.spyOn(questions, 'ask').mockImplementation(async (question) => {
    asked.push(question);
    return yes;
  });
  return asked;
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
async function press(name: string | RegExp) {
  await waitFor(() => expect(button(name)).toBeEnabled());
  await fireEvent.press(button(name));
}
const tick = async (name: RegExp) => fireEvent.press(await screen.findByRole('checkbox', { name }));
/** An answer that comes when told to. */
function later() {
  let send = (_: Response) => {};
  const waiting = new Promise<Response>((resolve) => {
    send = resolve;
  });
  return { answer: () => waiting, send: (from: Answer) => act(async () => send(await from())) };
}

describe('choosing several orders', () => {
  it('is offered where there is a next step, for the stage that is open', async () => {
    await openWith('/orders?stage=to_book', three);

    await press('Choose several');

    expect(await screen.findByRole('checkbox', { name: /#1/ })).not.toBeChecked();
    expect(button('Book')).toBeDisabled();
  });

  it.each([
    ['there is one order', 'to_book', [orderNamed(1)]],
    ['the orders wait for nothing', 'delivered', three.map((o) => ({ ...o, stage: 'delivered' }))],
  ])('is not offered when %s', async (_, stage, rows) => {
    await openWith(`/orders?stage=${stage}`, rows);

    expect(await screen.findByText(/^#1 /)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Choose several' })).not.toBeOnTheScreen();
  });

  it('counts what is ticked, and ticks all or none', async () => {
    await openWith(page, three);
    await tick(/#2/);
    expect(button('Book 1')).toBeOnTheScreen();

    await press('Untick all');
    expect(button('Book')).toBeDisabled();
    await press('Tick all');

    expect(button('Book 3')).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: /#3/ })).toBeChecked();
  });

  it('shows only the orders of the stage, with their warnings', async () => {
    const flags = [{ tone: 'bad', text: 'City not found' }];
    await openWith(page, [orderNamed(1, { flags }), orderNamed(9, { stage: 'to_confirm' })]);

    expect(await screen.findByRole('checkbox', { name: /#1.*City not found/ })).toBeOnTheScreen();
    expect(screen.queryByRole('checkbox', { name: /#9/ })).not.toBeOnTheScreen();
  });

  it('takes 50 at most', async () => {
    const many = Array.from({ length: 51 }, (_, index) => orderNamed(index + 1));
    await openWith(page, many);
    await screen.findByRole('checkbox', { name: /#1 / });

    await press('Tick all');

    expect(screen.getByText('Choose 50 orders at most.')).toBeOnTheScreen();
    expect(button('Book 51')).toBeDisabled();
  });
});

describe('doing something to several orders', () => {
  it('says what will happen first, and does nothing when the answer is no', async () => {
    const asked = answerQuestion(false);
    const book = actionFor('book', {});
    const risky = orderNamed(2, { risk: { level: 'high' } });
    await openWith(page, [orderNamed(1), risky], book.handler, service(false, true));
    await screen.findByRole('checkbox', { name: /#1/ });
    await press('Tick all');

    await press('Book 2');

    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatchObject({ title: 'Book 2 orders?', yes: 'Book 2' });
    expect(asked[0]?.text).toMatch(
      /#1, #2.*real parcels.*still unpaid.*Look at these first: #2 \(High return risk\).*messages the customer/s,
    );
    expect(button('Book 2')).toBeOnTheScreen();
    expect(book.calls).toEqual([]);
  });

  it('books them one after the other, each with an id of its own', async () => {
    answerQuestion(true);
    const first = later();
    const book = actionFor('book', { 1: first.answer, 2: bookedAs('PX-2'), 3: bookedAs('PX-3') });
    await openWith(page, three, book.handler);
    await tick(/#1/);
    await tick(/#3/);
    await press('Book 2');

    expect(await screen.findByText('Booking 1 of 2')).toBeOnTheScreen();
    expect(book.asked()).toEqual(['1']);
    await first.send(bookedAs('PX-1'));

    expect(await screen.findByText('Booked: 2 of 2 orders')).toBeOnTheScreen();
    expect(screen.getByText('#1: Booked with PostEx: PX-1')).toBeOnTheScreen();
    expect(book.asked()).toEqual(['1', '3']);
    expect(book.calls[0]?.body).toEqual({});
    expect(new Set(book.calls.map(({ requestId }) => requestId)).size).toBe(2);
    expect(book.calls[0]?.requestId).toBeTruthy();
  });

  it('goes on after an order the server refuses, and lists it', async () => {
    answerQuestion(true);
    const refused = answer({ error: 'City "Lhr" is not a PostEx city' }, 400);
    const book = actionFor('book', { 1: refused, 2: bookedAs('PX-2') });
    await openWith(page, three.slice(0, 2), book.handler);
    await screen.findByRole('checkbox', { name: /#1/ });
    await press('Tick all');

    await press('Book 2');

    expect(await screen.findByText('Booked: 1 of 2 orders')).toBeOnTheScreen();
    expect(screen.getByText('Not done')).toBeOnTheScreen();
    expect(screen.getByText('#1: City "Lhr" is not a PostEx city')).toBeOnTheScreen();
  });

  it.each([
    ['the server fails', answer({ error: 'PostEx did not answer' }, 500)],
    ['the connection drops', () => HttpResponse.error()],
    ['the reply makes no sense', answer({ hello: 1 })],
  ])('stops when %s, as a parcel may have been booked', async (_, failure) => {
    answerQuestion(true);
    const book = actionFor('book', { 1: bookedAs('PX-1'), 2: failure, 3: bookedAs('PX-3') });
    await openWith(page, three, book.handler);
    await screen.findByRole('checkbox', { name: /#1/ });
    await press('Tick all');

    await press('Book 3');

    expect(await screen.findByText('Booked: 1 of 3 orders')).toBeOnTheScreen();
    expect(screen.getByText('Check these orders')).toBeOnTheScreen();
    expect(screen.getByText(/^#2: .*A parcel may still have been booked/)).toBeOnTheScreen();
    expect(screen.getByText('Not started: 1 order')).toBeOnTheScreen();
    expect(screen.getByText('#3')).toBeOnTheScreen();
    expect(book.asked()).toEqual(['1', '2']);
  });

  it('goes on after a parcel that Shopify was not told about, and says what is left', async () => {
    answerQuestion(true);
    const half = { tracking: 'PX-1', courierName: 'PostEx', fulfilled: false, fulfillError: 'No' };
    const book = actionFor('book', { 1: answer(half), 2: bookedAs('PX-2') });
    await openWith(page, three.slice(0, 2), book.handler);
    await screen.findByRole('checkbox', { name: /#1/ });
    await press('Tick all');

    await press('Book 2');

    expect(await screen.findByText(/^#1: .*PX-1\. Do not book it again/)).toBeOnTheScreen();
    expect(screen.getByText('#2: Booked with PostEx: PX-2')).toBeOnTheScreen();
  });

  it('stops after the order it is at when asked to', async () => {
    answerQuestion(true);
    const first = later();
    const book = actionFor('book', { 1: first.answer, 2: bookedAs('PX-2') });
    await openWith(page, three, book.handler);
    await screen.findByRole('checkbox', { name: /#1/ });
    await press('Tick all');
    await press('Book 3');

    await press('Stop after this one');
    expect(await screen.findByRole('button', { name: 'Stopping after this one' })).toBeDisabled();
    await first.send(bookedAs('PX-1'));

    expect(await screen.findByText('Booked: 1 of 3 orders')).toBeOnTheScreen();
    expect(screen.getByText('#2, #3')).toBeOnTheScreen();
    expect(book.asked()).toEqual(['1']);
  });

  it('starts once for a double press', async () => {
    const asked = answerQuestion(true);
    const book = actionFor('book', { 1: later().answer });
    await openWith(page, three.slice(0, 1), book.handler);
    await tick(/#1/);
    await waitFor(() => expect(button('Book 1')).toBeEnabled());
    const start = button('Book 1');

    await fireEvent.press(start);
    await fireEvent.press(start);

    await waitFor(() => expect(book.asked()).toEqual(['1']));
    expect(asked).toHaveLength(1);
  });

  it('confirms orders, saying when they are booked by themselves after that', async () => {
    const asked = answerQuestion(true);
    const confirm = actionFor('confirm', { 1: answer({ ok: true }), 2: answer({ ok: true }) });
    const rows = [1, 2].map((number) => orderNamed(number, { stage: 'to_confirm' }));
    await openWith('/several-orders?stage=to_confirm', rows, confirm.handler, service(true));
    await screen.findByRole('checkbox', { name: /#1/ });
    await press('Tick all');
    expect(button('Book 2')).toBeOnTheScreen();

    await press('Confirm 2');

    expect(await screen.findByText('Confirmed: 2 of 2 orders')).toBeOnTheScreen();
    expect(asked[0]?.text).toMatch(/Auto-booking is on/);
    expect(confirm.calls.map(({ body }) => body)).toEqual([{ on: true }, { on: true }]);
  });

  it('marks booked orders fulfilled with their own tracking numbers', async () => {
    answerQuestion(true);
    const fulfil = actionFor('fulfill', { 1: answer({ tracking: 'PX-1' }) });
    const rows = [orderNamed(1, { stage: 'to_fulfill' })];
    await openWith('/several-orders?stage=to_fulfill', rows, fulfil.handler);
    await tick(/#1/);

    await press('Mark fulfilled 1');

    expect(await screen.findByText('#1: Fulfilled with PX-1')).toBeOnTheScreen();
    expect(fulfil.calls[0]?.body).toEqual({});
  });

  it('opens the login when the session has ended, and does no more', async () => {
    answerQuestion(true);
    const book = actionFor('book', { 1: answer({ error: 'Please log in' }, 401) });
    await openWith(page, three, book.handler);
    await screen.findByRole('checkbox', { name: /#1/ });
    await press('Tick all');

    await press('Book 3');

    expect(await screen.findByLabelText('Email')).toBeOnTheScreen();
    expect(book.asked()).toEqual(['1']);
  });
});

describe('leaving and returning', () => {
  it('goes on while another page is open, and still says how it went', async () => {
    answerQuestion(true);
    const first = later();
    const book = actionFor('book', { 1: first.answer, 2: bookedAs('PX-2') });
    await openWith('/orders?stage=to_book', three.slice(0, 2), book.handler);
    await press('Choose several');
    await screen.findByRole('checkbox', { name: /#1/ });
    await press('Tick all');
    await press('Book 2');
    await screen.findByText('Booking 1 of 2');

    await press('Back');
    await first.send(bookedAs('PX-1'));
    await waitFor(() => expect(book.asked()).toEqual(['1', '2']));
    await press('Choose several');

    expect(await screen.findByText('Booked: 2 of 2 orders')).toBeOnTheScreen();
  });

  it('returns to the orders that are left when closed', async () => {
    answerQuestion(true);
    let rows = three.slice(0, 2);
    const book = actionFor('book', { 1: bookedAs('PX-1') });
    const list = get('/api/ops/orders', () => HttpResponse.json({ rows }));
    await openWith(page, [], book.handler, list);
    await tick(/#1/);
    rows = [orderNamed(1, { stage: 'in_transit' }), orderNamed(2)];
    await press('Book 1');

    await press('Close');

    await waitFor(() =>
      expect(screen.queryByRole('checkbox', { name: /#1/ })).not.toBeOnTheScreen(),
    );
    expect(await screen.findByRole('checkbox', { name: /#2/ })).not.toBeChecked();
  });

  it('keeps the warning on the order itself', async () => {
    answerQuestion(true);
    const book = actionFor('book', { 1042: answer({ error: 'PostEx did not answer' }, 500) });
    const detail = get('/api/ops/orders/1042', reply(newOrder));
    await openWith(page, [orderNamed(1042)], book.handler, detail);
    await tick(/#1042/);
    await press('Book 1');

    await press(/^#1042: /);

    expect(await screen.findByText('Check this order')).toBeOnTheScreen();
  });
});
