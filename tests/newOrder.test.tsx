import { AccessibilityInfo, Keyboard } from 'react-native';
import { HttpResponse, type JsonBodyType } from 'msw';

import { type Question, questions } from '@/shared/ui';

import { act, fireEvent, openApp, screen, waitFor, within } from './support/app';
import { newOrder as detail } from './support/orderActions';
import { brokenOperations, savedItems } from './support/secureStore';
import { get, me, post, reply, server } from './support/server';

const gold = { id: 'v1', title: 'Gold', price: 1500, sku: 'RING-G', stock: 3 };
const setup = {
  products: [
    { title: 'Pearl Ring', image: null, variants: [gold, { ...gold, id: 'v2', title: 'Silver' }] },
    {
      title: 'Cuff Bracelet',
      image: null,
      variants: [{ ...gold, id: 'v3', title: '', price: 900 }],
    },
  ],
  discounts: {
    available: true,
    codes: [
      { code: 'EID10', kind: 'percent', value: 10, summary: '10% off', allItems: true },
      { code: 'RINGS', kind: 'amount', value: 200, summary: 'Rs 200 off rings', allItems: false },
    ],
  },
  methods: ['Bank transfer', 'JazzCash'],
  couriers: [{ id: 'postex', name: 'PostEx' }],
};
const priced = (price: number) => ({
  ...setup,
  products: [{ title: 'Pearl Ring', image: null, variants: [{ ...gold, price }] }],
});

const made = (total = 1500, outstanding = total) => ({
  numericId: '1042',
  name: '#1042',
  total,
  outstanding,
});
const parcel = { tracking: 'PX-1', courierName: 'PostEx', fulfilled: true, fulfillError: null };
const booked = { order: made(), advance: 0, booking: parcel, bookError: null };
const unbooked = { ...booked, booking: null };

type Sent = { body: Record<string, unknown>; requestId: string | null };

/** The server's side of taking an order. `offers` are what the store sells, one for each time it is asked. */
function shop({
  answer = reply(booked) as () => Response | Promise<Response>,
  offers = [setup] as JsonBodyType[],
} = {}) {
  const sent: Sent[] = [];
  let reads = 0;
  server.use(
    get('/api/ops/new-order', () =>
      HttpResponse.json(offers[Math.min(reads++, offers.length - 1)] ?? null),
    ),
    post('/api/ops/new-order', async ({ request }) => {
      const body = (await request.json()) as Sent['body'];
      sent.push({ body, requestId: request.headers.get('Idempotency-Key') });
      return answer();
    }),
    get('/api/couriers/postex/cities', ({ request }) => {
      const typed = new URL(request.url).searchParams.get('q')?.toLowerCase() ?? '';
      const cities = ['Lahore', 'Lala Musa'];
      return HttpResponse.json(cities.filter((city) => city.toLowerCase().includes(typed)));
    }),
    get('/api/ops/service', reply({ autoBook: true, settings: { notifyCustomer: true } })),
    get('/api/ops/orders/1042', reply(detail)),
  );
  return sent;
}

function answerQuestions(...answers: boolean[]) {
  const asked: Question[] = [];
  jest.spyOn(questions, 'ask').mockImplementation(async (question) => {
    asked.push(question);
    return answers[asked.length - 1] ?? answers.at(-1) ?? false;
  });
  return asked;
}

const mayExist = /The order for Sana Iqbal \(Rs 1,500, sent .*\) may exist all the same/;

const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
async function press(name: string | RegExp) {
  await waitFor(() => expect(screen.getByRole('button', { name })).toBeEnabled());
  await fireEvent.press(screen.getByRole('button', { name }));
}

async function open(path = '/new-order') {
  savedItems.set('marginkite.session', 'tok-1');
  await openApp(path);
  if (path === '/new-order') await screen.findByLabelText('Add a product');
}

async function addRing() {
  await type('Add a product', 'gold');
  await press('Add Pearl Ring (Gold)');
}

async function fillIn({ city = 'lahore' } = {}) {
  await addRing();
  await type('Name', 'Sana Iqbal');
  await type('Phone', '0300 1234567');
  await type('House, street, area', 'House 12, Street 4');
  await type('City', city);
  if (city === 'lahore') await screen.findByText('PostEx delivers to Lahore');
}

describe('filling in a new order', () => {
  it('opens from the order list', async () => {
    shop();
    await open('/orders');

    await press('New order');

    expect(await screen.findByLabelText('Add a product')).toBeOnTheScreen();
  });

  it('adds up what is ordered, and takes it out again', async () => {
    shop();
    await open();
    await addRing();
    await addRing();
    expect(screen.getByLabelText('Collect on delivery: Rs 3,000')).toBeOnTheScreen();

    await press('One less of Pearl Ring (Gold)');
    await press('Remove Pearl Ring (Gold)');

    expect(screen.getByLabelText('Collect on delivery: Rs 0')).toBeOnTheScreen();
  });

  it('takes off a code of the store and what was paid ahead', async () => {
    shop();
    await open();
    await addRing();

    await press('EID10 · 10% off');
    await press('Part paid');
    await type('Amount paid', '350');

    expect(screen.getByLabelText('Total: Rs 1,350')).toBeOnTheScreen();
    expect(screen.getByLabelText('Collect on delivery: Rs 1,000')).toBeOnTheScreen();
  });

  it('warns of a code that is for some products only', async () => {
    shop();
    await open();

    await press('RINGS · Rs 200 off rings');

    expect(screen.getByText(/some products only/)).toBeOnTheScreen();
  });

  it('asks what an unknown code takes off', async () => {
    shop();
    await open();
    await addRing();

    await type('Discount code (optional)', 'FRIEND');
    await press('Amount off');
    await type('Amount', '500');

    expect(screen.getByLabelText('Total: Rs 1,000')).toBeOnTheScreen();
  });

  it('closes the keyboard once a product is picked, so the rest of the order can be seen', async () => {
    shop();
    await open();
    const dismiss = jest.spyOn(Keyboard, 'dismiss');

    await addRing();

    expect(dismiss).toHaveBeenCalled();
    dismiss.mockRestore();
  });

  it('closes the keyboard, so that the page stays where it says what is missing', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    shop();
    await open();

    await press('Create and book');

    expect(dismiss).toHaveBeenCalled();
  });

  it('keeps the total and the next step under the thumb, and reads out what is missing', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    shop();
    await open();
    const bar = () => within(screen.getByTestId('bottom-bar'));
    await addRing();

    await press('Create and book');

    expect(bar().getByRole('button', { name: 'Create and book' })).toBeOnTheScreen();
    expect(bar().getByLabelText('Order total: Rs 1,500')).toBeOnTheScreen();
    expect(
      bar().getByText(/^Not created yet\. \d things to fix, starting with: .*customer's name/),
    ).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith(expect.stringMatching(/^Not created yet\./));
    expect(bar().queryByLabelText('Add a product')).not.toBeOnTheScreen();
  });

  it('says what is missing, and sends and asks nothing', async () => {
    const sent = shop();
    const asked = answerQuestions(true);
    await open();

    await press('Create and book');

    expect(
      screen.getByText(/^Not created yet\. \d things to fix, starting with: Add a product/),
    ).toBeOnTheScreen();
    expect(asked).toEqual([]);
    expect(sent).toEqual([]);
  });

  it('has a city picked from the ones the courier delivers to', async () => {
    const sent = shop();
    answerQuestions(true);
    await open();
    await fillIn({ city: 'la' });
    await screen.findByRole('button', { name: 'Pick Lahore' });
    await press('Create and book');
    expect(screen.getByText('Pick a city that PostEx delivers to')).toBeOnTheScreen();

    await press('Pick Lala Musa');
    await press('Create and book');

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.body).toMatchObject({ cityName: 'Lala Musa', address: { city: 'Lala Musa' } });
  });

  it('says why the cities of the courier are not known', async () => {
    shop();
    server.use(get('/api/couriers/postex/cities', reply({ error: 'PostEx is down' }, 400)));
    await open();

    await type('City', 'Lahore');

    expect(await screen.findByText('PostEx is down')).toBeOnTheScreen();
    await press('Create and book');
    expect(screen.getByText('PostEx is down')).toBeOnTheScreen();

    server.use(get('/api/couriers/postex/cities', reply(['Lahore'])));
    await press('Look for the city again');

    expect(await screen.findByText('PostEx delivers to Lahore')).toBeOnTheScreen();
    expect(screen.queryByText(/^Pick a city/)).not.toBeOnTheScreen();
  });

  it('stops naming a problem once it is solved', async () => {
    shop();
    await open();
    await press('Create and book');
    expect(screen.getByText("Enter the customer's name")).toBeOnTheScreen();

    await type('Name', 'Sana');

    expect(screen.queryByText("Enter the customer's name")).not.toBeOnTheScreen();
    expect(screen.getByText('Enter the full phone number')).toBeOnTheScreen();
  });

  it('finds a city that many others contain', async () => {
    shop();
    const others = Array.from({ length: 12 }, (_, at) => `Kot ${at}`);
    server.use(get('/api/couriers/postex/cities', reply([...others, 'Kot'])));
    await open();

    await type('City', 'kot');

    expect(await screen.findByText('PostEx delivers to Kot')).toBeOnTheScreen();
  });

  it('looks for the city again with another courier', async () => {
    const tcs = { id: 'tcs', name: 'TCS' };
    shop({ offers: [{ ...setup, couriers: [...setup.couriers, tcs] }] });
    server.use(get('/api/couriers/tcs/cities', reply(['LAHORE'])));
    await open();
    await type('City', 'Lahore');
    await screen.findByText('PostEx delivers to Lahore');

    await press('TCS');

    expect(await screen.findByText('TCS delivers to LAHORE')).toBeOnTheScreen();
  });

  it('takes no orders for a store abroad, whose addresses it cannot send', async () => {
    shop();
    const abroad = { ...me, store: { ...me.store, currency: 'USD' } };
    server.use(get('/api/me', reply(abroad)));
    savedItems.set('marginkite.session', 'tok-1');
    await openApp('/new-order');

    expect(await screen.findByText('Only for stores in Pakistan')).toBeOnTheScreen();
  });

  it('takes any city when nothing is booked yet', async () => {
    const sent = shop({ answer: reply(unbooked) });
    const asked = answerQuestions(true);
    await open();
    await fillIn({ city: 'Chak 12' });
    await fireEvent(screen.getByLabelText('Book with PostEx now'), 'valueChange', false);

    await press('Create order');

    expect(await screen.findByText('Created. It waits under Ready to book.')).toBeOnTheScreen();
    expect(sent[0]?.body).toMatchObject({ book: false, address: { city: 'Chak 12' } });
    expect(asked[0]?.text).toMatch(/Auto-booking is on/);
  });

  it('never books with a courier that sells its labels', async () => {
    shop({ offers: [{ ...setup, couriers: [{ id: 'easypost', name: 'EasyPost' }] }] });
    await open();

    expect(screen.getByRole('button', { name: 'Create order' })).toBeOnTheScreen();
    expect(screen.queryByLabelText(/EasyPost/)).not.toBeOnTheScreen();
  });

  it('says why when no order can be made, such as without Shopify', async () => {
    savedItems.set('marginkite.session', 'tok-1');
    const refusal = { error: 'Connect Shopify to create orders' };
    server.use(get('/api/ops/new-order', reply(refusal, 400)));
    await openApp('/new-order');

    expect(await screen.findByText('Connect Shopify to create orders')).toBeOnTheScreen();
  });
});

describe('creating the order', () => {
  it('tells everything first, sends it once and opens the order', async () => {
    const sent = shop();
    const asked = answerQuestions(true);
    await open();
    await fillIn();

    await press('Create and book');

    expect(await screen.findByText(/^Created and booked with PostEx: PX-1\./)).toBeOnTheScreen();
    expect(sent).toHaveLength(1);
    expect(sent[0]?.requestId).toMatch(/^[\da-f-]{36}$/);
    expect(sent[0]?.body).toEqual({
      customer: { name: 'Sana Iqbal', phone: '0300 1234567', email: '' },
      address: { address1: 'House 12, Street 4', city: 'lahore' },
      lines: [{ variantId: 'v1', quantity: 1 }],
      shipping: 0,
      discount: null,
      payment: { type: 'cod', method: 'Bank transfer' },
      note: '',
      notify: false,
      book: true,
      courier: 'postex',
      cityName: 'Lahore',
    });
    const text = asked[0]?.text ?? '';
    for (const part of [
      '1× Pearl Ring (Gold)',
      'Sana Iqbal, 0300 1234567, House 12, Street 4',
      'Total Rs 1,500. All of it is collected on delivery.',
      'booked with PostEx to Lahore',
      'messages the customer',
    ])
      expect(text).toContain(part);
    expect(asked).toHaveLength(1);
  });

  it('says in the question what is paid, what is short and who is emailed', async () => {
    shop();
    const asked = answerQuestions(false);
    await open();
    await fillIn();
    for (let more = 0; more < 3; more += 1) await press('One more of Pearl Ring (Gold)');
    await press('Paid in full');
    await press('JazzCash');
    await type('Email (optional)', 'sana@example.com');
    await fireEvent(screen.getByLabelText(/^Email the customer/), 'valueChange', true);

    await press('Create and book');

    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]?.text).toContain('Rs 6,000 is recorded as paid by JazzCash. Rs 0 is collected');
    expect(asked[0]?.text).toContain('More than there is in stock: Pearl Ring (Gold) (3)');
    expect(asked[0]?.text).toContain('emails the confirmation to sana@example.com');
  });

  it('says in the question what the code and shipping do to the price, and the note', async () => {
    shop();
    const asked = answerQuestions(false);
    await open();
    await fillIn();
    await press('EID10 · 10% off');
    await type('Shipping charge (optional)', '200');
    await type('Note (optional)', 'Gift wrap');

    await press('Create and book');

    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]?.text).toContain(
      'Total Rs 1,550, with Rs 150 off with the code EID10 and Rs 200 for shipping.',
    );
    expect(asked[0]?.text).toContain('Note: Gift wrap');
  });

  it('sends nothing after a no, and keeps what was filled in', async () => {
    const sent = shop();
    answerQuestions(false);
    await open();
    await fillIn();

    await press('Create and book');
    await act(() => jest.advanceTimersByTimeAsync(500));

    expect(sent).toEqual([]);
    expect(screen.getByLabelText('Name').props.value).toBe('Sana Iqbal');
  });

  it('sends one order when pressed twice', async () => {
    const sent = shop();
    answerQuestions(true);
    await open();
    await fillIn();
    const button = screen.getByRole('button', { name: 'Create and book' });

    await act(async () => {
      button.props.onClick?.({ stopPropagation: () => {} });
      button.props.onClick?.({ stopPropagation: () => {} });
    });

    await screen.findByText(/^Created and booked/);
    expect(sent).toHaveLength(1);
  });

  it.each([
    ['a price', priced(1800), 'Pearl Ring (Gold) now costs Rs 1,800'],
    ['what is sold', { ...setup, products: [] }, 'Pearl Ring (Gold) is no longer for sale'],
  ])('sends nothing when %s changed meanwhile', async (_, now, words) => {
    const sent = shop({ offers: [setup, now] });
    answerQuestions(true);
    await open();
    await fillIn();

    await press('Create and book');

    expect(await screen.findByText(new RegExp(words.replace(/[()]/g, '\\$&')))).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  it('sends nothing when a discount code ended meanwhile', async () => {
    const sent = shop({ offers: [setup, { ...setup, discounts: { available: true, codes: [] } }] });
    answerQuestions(true);
    await open();
    await fillIn();
    await press('EID10 · 10% off');

    await press('Create and book');

    expect(await screen.findByText(/the code EID10 is no longer active/)).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  it('says so when the discount codes could not be read again', async () => {
    const sent = shop({
      offers: [setup, { ...setup, discounts: { available: false, codes: [] } }],
    });
    answerQuestions(true);
    await open();
    await fillIn();
    await press('EID10 · 10% off');

    await press('Create and book');

    expect(await screen.findByText(/the code EID10 could not be checked/)).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });
});

describe('an order that may exist', () => {
  /** Leaves one order unclear: its answer never arrived, or the server failed. */
  async function leaveUnclear(first: () => Response) {
    let tries = 0;
    const sent = shop({ answer: () => ((tries += 1) === 1 ? first() : reply(booked)()) });
    const asked = answerQuestions(true);
    await open();
    await fillIn();
    await press('Create and book');
    await screen.findByText(mayExist);
    return { sent, asked };
  }

  it('is sent again with the same id, so that the server makes no second one', async () => {
    const { sent } = await leaveUnclear(() => HttpResponse.error());

    await press('Create and book');

    expect(await screen.findByText(/^Created and booked/)).toBeOnTheScreen();
    expect(sent[1]?.requestId).toBe(sent[0]?.requestId);
    expect(savedItems.get('marginkite.unfinished-orders.s1')).toBeUndefined();
  });

  it.each([
    ['the server had answered', reply({ error: 'Shopify is down' }, 500), async () => {}],
    ['the order changed', () => HttpResponse.error(), () => type('Name', 'Hina')],
    ['the warning was dismissed', () => HttpResponse.error(), () => press('Dismiss')],
  ])('gets a new id when %s', async (_, first, meanwhile) => {
    const { sent } = await leaveUnclear(first);
    await meanwhile();

    await press('Create and book');

    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]?.requestId).not.toBe(sent[0]?.requestId);
  });

  it('is still warned of after an order for someone else', async () => {
    const { sent } = await leaveUnclear(() => HttpResponse.error());
    await type('Name', 'Hina Aslam');
    await press('Create and book');
    await screen.findByText(/^Created and booked/);

    expect(sent).toHaveLength(2);
    expect(savedItems.get('marginkite.unfinished-orders.s1')).toContain('Sana Iqbal');
    expect(savedItems.get('marginkite.unfinished-orders.s1')).not.toContain('Hina');
  });

  it('is noted before it is sent, for when the app is closed meanwhile', async () => {
    let noted: string | undefined;
    shop({
      answer: () => {
        noted = savedItems.get('marginkite.unfinished-orders.s1');
        return reply(booked)();
      },
    });
    answerQuestions(true);
    await open();
    await fillIn();

    await press('Create and book');

    await screen.findByText(/^Created and booked/);
    expect(noted).toContain('Sana Iqbal');
  });

  it('is told on the Orders page after the app was closed, until dismissed', async () => {
    const entry = { id: 'a', customer: 'Sana Iqbal', total: 'Rs 1,500', at: Date.now() };
    savedItems.set('marginkite.unfinished-orders.s1', JSON.stringify([entry]));
    shop();
    await open('/orders');
    expect(await screen.findByText(mayExist)).toBeOnTheScreen();

    await press('Dismiss');

    await waitFor(() => expect(screen.queryByText(mayExist)).not.toBeOnTheScreen());
    await waitFor(() => expect(savedItems.get('marginkite.unfinished-orders.s1')).toBeUndefined());
  });

  it('is sent and warned of by a phone that cannot save', async () => {
    brokenOperations.add('set');
    await leaveUnclear(() => HttpResponse.error());

    expect(screen.getByText(mayExist)).toBeOnTheScreen();
  });
});

describe('when creating goes wrong', () => {
  it('passes on a refusal and keeps the form', async () => {
    const refusal = { error: 'Creating the order in Shopify: Phone is invalid' };
    shop({ answer: reply(refusal, 400) });
    answerQuestions(true);
    await open();
    await fillIn();

    await press('Create and book');

    expect(await screen.findByText('Not done')).toBeOnTheScreen();
    expect(screen.getByText(refusal.error)).toBeOnTheScreen();
    expect(screen.getByLabelText('Phone').props.value).toBe('0300 1234567');
  });

  it.each([
    ['the connection drops', () => HttpResponse.error()],
    ['the server fails', reply({ error: 'Shopify did not answer' }, 500)],
    ['the reply makes no sense', reply({ ok: true })],
  ])('says the order may exist when %s, and again before the next try', async (_, answer) => {
    const sent = shop({ answer });
    const asked = answerQuestions(true, false);
    await open();
    await fillIn();
    await press('Create and book');
    expect(await screen.findByText(mayExist)).toBeOnTheScreen();

    await press('Create and book');

    await waitFor(() => expect(asked).toHaveLength(2));
    expect(asked[1]?.text).toMatch(/^First check what was sent before\..*may exist/);
    expect(sent).toHaveLength(1);
  });

  it('keeps that warning when a later try is refused', async () => {
    let tries = 0;
    shop({
      answer: () =>
        (tries += 1) === 1 ? HttpResponse.error() : reply({ error: 'Phone is invalid' }, 400)(),
    });
    answerQuestions(true);
    await open();
    await fillIn();
    await press('Create and book');
    await screen.findByText(mayExist);

    await press('Create and book');

    expect(await screen.findByText('Phone is invalid')).toBeOnTheScreen();
    expect(screen.getByText(mayExist)).toBeOnTheScreen();
  });

  it.each([
    [
      'it could not be booked',
      { ...unbooked, bookError: 'PostEx did not answer' },
      /no parcel was confirmed\. PostEx did not answer\. Look in your PostEx account/,
    ],
    [
      'Shopify did not mark it fulfilled',
      { ...booked, booking: { ...parcel, fulfilled: false } },
      /PX-1.*Do not book it again/,
    ],
    [
      'Shopify came to another total',
      { ...booked, order: made(1700) },
      /Shopify made the total Rs 1,700 instead of Rs 1,500/,
    ],
    [
      'another amount was recorded as paid',
      { ...booked, advance: 1500 },
      /Rs 1,500 is recorded as paid instead of Rs 0/,
    ],
  ])('opens the order with what to check when %s', async (_, answer, words) => {
    shop({ answer: reply(answer) });
    answerQuestions(true);
    await open();
    await fillIn();

    await press('Create and book');

    expect(await screen.findByText(words)).toBeOnTheScreen();
    expect(screen.getByText('Check this order')).toBeOnTheScreen();
  });

  it('opens the login when the session has ended', async () => {
    shop({ answer: reply({ error: 'Please log in.' }, 401) });
    answerQuestions(true);
    await open();
    await fillIn();

    await press('Create and book');

    expect(await screen.findByText('Your session ended. Log in again.')).toBeOnTheScreen();
  });
});

describe('leaving a new order', () => {
  it('goes at once when nothing was filled in', async () => {
    shop();
    const asked = answerQuestions(false);
    await open('/orders');
    await press('New order');
    await screen.findByLabelText('Add a product');

    await press('Back');

    expect(await screen.findByLabelText('Search orders')).toBeOnTheScreen();
    expect(asked).toEqual([]);
  });

  it('asks before throwing away what was filled in', async () => {
    shop();
    const asked = answerQuestions(false, true);
    await open('/orders');
    await press('New order');
    await screen.findByLabelText('Add a product');
    await type('Name', 'Sana');

    await press('Back');
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(screen.getByLabelText('Name')).toBeOnTheScreen();
    await press('Back');

    expect(await screen.findByLabelText('Search orders')).toBeOnTheScreen();
    expect(asked[1]?.title).toBe('Discard this order?');
  });

  /** Opens the form from the Orders page and has it send an order that is answered on command. */
  async function sendSlowly(answer: () => Response) {
    let finish = () => {};
    const waits = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const sent = shop({ answer: () => waits.then(answer) });
    await open('/orders');
    await press('New order');
    await screen.findByLabelText('Add a product');
    await fillIn();
    return { sent, finish };
  }

  it('goes on creating it, and tells on the Orders page when that failed', async () => {
    const { sent, finish } = await sendSlowly(reply({ error: 'Phone is invalid' }, 400));
    const asked = answerQuestions(true);
    await press('Create and book');
    await waitFor(() => expect(sent).toHaveLength(1));

    await press('Back');
    expect(await screen.findByLabelText('Search orders')).toBeOnTheScreen();
    expect(asked[1]?.title).toBe('Leave while it is being created?');
    finish();

    expect(await screen.findByText('Phone is invalid')).toBeOnTheScreen();
  });

  it('stays with the order when it was created while asked about leaving', async () => {
    const { sent, finish } = await sendSlowly(reply(booked));
    let leave = (_: boolean) => {};
    jest
      .spyOn(questions, 'ask')
      .mockResolvedValueOnce(true)
      .mockReturnValueOnce(new Promise((resolve) => (leave = resolve)));
    await press('Create and book');
    await waitFor(() => expect(sent).toHaveLength(1));
    await press('Back');
    finish();
    await screen.findByText(/^Created and booked/);

    await act(async () => leave(true));

    expect(screen.getByText(/^Created and booked/)).toBeOnTheScreen();
  });
});
