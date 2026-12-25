import { focusManager } from '@tanstack/react-query';
import { HttpResponse, type JsonBodyType } from 'msw';

import { type Question, questions } from '@/shared/ui';

import { createFakeCosting } from '../e2e/costing.ts';

import { act, fireEvent, openApp, screen, waitFor } from './support/app';
import { button, press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { get, post, put, remove, reply, server } from './support/server';

type Sent = { method: string; path: string; body: Record<string, unknown> };

/** The fake server of the phone tests, noting every change that arrives. */
function serve() {
  const answer = createFakeCosting();
  const sent: Sent[] = [];
  const pass = async ({ request }: { request: Request }) => {
    const { method, url } = request;
    const { pathname } = new URL(url);
    const body = method === 'GET' ? {} : ((await request.json()) as Record<string, unknown>);
    if (method !== 'GET') sent.push({ method, path: pathname, body });
    const { status, body: said } = answer(method, pathname, body)!;
    return HttpResponse.json(said as JsonBodyType, { status });
  };
  server.use(
    get('/api/costing', pass),
    put('/api/costing/items/:sku', pass),
    remove('/api/costing/items/:sku', pass),
    put('/api/costing/rules', pass),
    post('/api/costing/sync-costs', pass),
  );
  return sent;
}

async function open(path = '/costing') {
  savedItems.set('marginkite.session', 'tok-1');
  await openApp(path);
}

const type = async (label: string, text: string) =>
  fireEvent.changeText(await screen.findByLabelText(label), text);

function answerQuestions(yes: boolean) {
  const asked: Question[] = [];
  jest.spyOn(questions, 'ask').mockImplementation((question) => {
    asked.push(question);
    return Promise.resolve(yes);
  });
  return asked;
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-01-15T09:00:00Z') });
});
afterEach(async () => {
  jest.restoreAllMocks();
  await act(() => focusManager.setFocused(undefined));
});

describe('the list of costs', () => {
  it('opens from the Business tab and says what each product costs and leaves', async () => {
    serve();
    await open('/business');
    await press('Costing');

    expect(
      await button('Pearl Ring, RNG001, Rs 2,500, Costs Rs 1,495 · 40% margin, Below your rule'),
    ).toBeOnTheScreen();
    expect(await button('Leather Strap, LS-1, Rs 1,200, No cost yet')).toBeOnTheScreen();
    expect(await button('Rose Bracelet, Rs 2,700, No SKU')).toBeOnTheScreen();
    expect(screen.getByLabelText('Products with a cost: 1 of 3')).toBeOnTheScreen();
    expect(screen.getByLabelText('Average margin, before ads: 40%')).toBeOnTheScreen();
    // 13 rings of 850.
    expect(screen.getByLabelText('Stock, at what you paid: Rs 11,050')).toBeOnTheScreen();
  });

  it('shows those without a cost', async () => {
    serve();
    await open();
    await press(/^No cost, 2|^No cost.*2/);
    expect(await screen.findByText('Leather Strap')).toBeOnTheScreen();
    expect(screen.queryByText('Pearl Ring')).not.toBeOnTheScreen();
  });

  it('clears a search with one press', async () => {
    serve();
    await open();
    await type('Search costs', 'pearl');
    await waitFor(() => expect(screen.queryByText('Leather Strap')).toBeNull());
    await press('Clear search');
    expect(await screen.findByText('Leather Strap')).toBeOnTheScreen();
    expect(screen.getByLabelText('Search costs')).toHaveDisplayValue('');
  });

  it('tells Shopify the costs once that is confirmed', async () => {
    const sent = serve();
    const asked = answerQuestions(true);
    await open();
    await press('Send 1 cost to Shopify');
    expect(await screen.findByText('Shopify now has 1 cost from here.')).toBeOnTheScreen();
    expect(asked[0]?.text).toMatch(/No price changes/);
    expect(sent).toEqual([{ method: 'POST', path: '/api/costing/sync-costs', body: {} }]);
    await waitFor(() => expect(screen.queryByText(/^Send 1 cost/)).toBeNull());
  });

  it.each([
    ['fails', () => HttpResponse.json({ error: 'Something went wrong' }, { status: 500 })],
    ['gets no answer', () => new Promise<never>(() => undefined)],
  ])('tries once when sending costs %s, reads the list again and asks again', async (_, fail) => {
    const fake = createFakeCosting();
    let reads = 0;
    let sends = 0;
    server.use(
      get('/api/costing', () => {
        reads += 1;
        return HttpResponse.json(fake('GET', '/api/costing', {})!.body as JsonBodyType);
      }),
      post('/api/costing/sync-costs', () => {
        sends += 1;
        return fail();
      }),
    );
    const asked = answerQuestions(true);
    await open();
    await press('Send 1 cost to Shopify');
    await waitFor(() => expect(sends).toBe(1));
    await act(() => jest.advanceTimersByTimeAsync(180_000));
    expect(await screen.findByText(/It may still have been saved/)).toBeOnTheScreen();
    await waitFor(() => expect(reads).toBe(2));
    expect(asked).toHaveLength(1);

    const askedAgain = answerQuestions(false);
    await press('Send 1 cost to Shopify');
    await waitFor(() => expect(askedAgain).toHaveLength(1));
    expect(sends).toBe(1);
  });

  it('shows nothing of the sample store', async () => {
    const [body] = [createFakeCosting()('GET', '/api/costing', {})!.body as object];
    server.use(get('/api/costing', reply({ ...body, live: false } as JsonBodyType)));
    await open();
    expect(await screen.findByText('Shopify is not connected')).toBeOnTheScreen();
    expect(screen.queryByText('Pearl Ring')).not.toBeOnTheScreen();
  });
});

describe('the cost of a product', () => {
  it('shows the price it needs while it is typed, and saves it without touching the price', async () => {
    const sent = serve();
    await open();
    await press(/^Pearl Ring/);
    // 1,495 × 2.5 = 3,737.50
    expect(await screen.findByLabelText('Suggested price: Rs 3,799')).toBeOnTheScreen();
    expect(screen.getByLabelText('At Rs 2,500, as now: Rs 1,005 · 40%')).toBeOnTheScreen();

    await type('You pay for one', '2,000');
    // 2,645 × 2
    expect(await screen.findByLabelText('Suggested price: Rs 5,299')).toBeOnTheScreen();
    expect(screen.getByLabelText('At Rs 2,500, as now: −Rs 145 · loss')).toBeOnTheScreen();
    await press('Save cost');

    expect(await button(/^Pearl Ring, RNG001, Rs 2,500, Costs Rs 2,645/)).toBeOnTheScreen();
    expect(sent).toEqual([
      {
        method: 'PUT',
        path: '/api/costing/items/RNG001',
        body: {
          purchase: 2000,
          packaging: 300,
          shipping: 245,
          extras: { card: 100 },
          markup: null,
          note: '',
          applyPrice: false,
        },
      },
    ]);
  });

  it('changes the price customers pay only after saying so', async () => {
    const sent = serve();
    const asked = answerQuestions(false);
    await open('/costing/RNG001');
    await fireEvent(await screen.findByLabelText('Also change the price'), 'valueChange', true);
    expect(await screen.findByText('All 2 variants get this price.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Price')).toHaveDisplayValue('3799');
    await type('Price', '3500');
    await type('Price before the sale (optional)', '');
    await press('Save cost and price');
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatchObject({
      title: 'Sell Pearl Ring at Rs 3,500?',
      text: 'Both variants get this one price, whatever each costs now. It replaces Rs 2,500.',
    });
    expect(sent).toEqual([]);

    answerQuestions(true);
    await press('Save cost and price');
    expect(await button(/^Pearl Ring, RNG001, Rs 3,500/)).toBeOnTheScreen();
    expect(sent[0]?.body).toMatchObject({ applyPrice: true, price: 3500, compareAtPrice: null });
  });

  it('names every variant with what it costs now and after', async () => {
    serve();
    const all = createFakeCosting()('GET', '/api/costing', {})!.body as { rows: object[] };
    const variants = [
      { id: '1', title: 'Size 6', price: 2500 },
      { id: '2', title: 'Size 7', price: 2800 },
      { id: '3', title: null, price: 3200 },
    ];
    const ring = { ...all.rows[0], variants, priceMax: 3200 };
    server.use(get('/api/costing', reply({ ...all, rows: [ring] } as JsonBodyType)));
    const asked = answerQuestions(false);
    await open('/costing/RNG001');
    await fireEvent(await screen.findByLabelText('Also change the price'), 'valueChange', true);
    await type('Price', '3500');
    await type('Price before the sale (optional)', '');
    await press('Save cost and price');
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]?.text).toBe(
      [
        'All 3 variants get this one price:',
        'Size 6: Rs 2,500 now, Rs 3,500 after',
        'Size 7: Rs 2,800 now, Rs 3,500 after',
        'Variant 3: Rs 3,200 now, Rs 3,500 after',
      ].join('\n'),
    );
  });

  it('says that a price without one before the sale removes the crossed-out price', async () => {
    serve();
    const all = createFakeCosting()('GET', '/api/costing', {})!.body as { rows: object[] };
    const onSale = { ...all.rows[0], compareAt: 2999 };
    server.use(get('/api/costing', reply({ ...all, rows: [onSale] } as JsonBodyType)));
    const asked = answerQuestions(false);
    await open('/costing/RNG001');
    await fireEvent(await screen.findByLabelText('Also change the price'), 'valueChange', true);
    await type('Price before the sale (optional)', '');
    await press('Save cost and price');
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]?.text).toBe(
      'Both variants get this one price, whatever each costs now. It replaces Rs 2,500 and removes the crossed-out Rs 2,999.',
    );
  });

  it('warns of a price below what it costs, and shows what that price leaves', async () => {
    serve();
    const asked = answerQuestions(false);
    await open('/costing/RNG001');
    await type('You pay for one', '2,000');
    await fireEvent(await screen.findByLabelText('Also change the price'), 'valueChange', true);
    expect(
      await screen.findByLabelText('Leaves at Rs 5,299, before ads: Rs 2,654 · 50%'),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/below what it costs you/)).toBeNull();

    await type('Price', '2500');
    expect(await screen.findByText('This is Rs 145 below what it costs you.')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Leaves at Rs 2,500, before ads: −Rs 145 · loss'),
    ).toBeOnTheScreen();
    await press('Save cost and price');
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]?.text).toMatch(/\nThis is Rs 145 below what it costs you\.$/);
  });

  it('changes a price once when the answer is unclear, and asks again before another try', async () => {
    serve();
    let saves = 0;
    server.use(
      put('/api/costing/items/RNG001', () => {
        saves += 1;
        return HttpResponse.json({ error: 'Something went wrong' }, { status: 500 });
      }),
    );
    const asked = answerQuestions(true);
    await open('/costing/RNG001');
    await fireEvent(await screen.findByLabelText('Also change the price'), 'valueChange', true);
    await type('Price', '3500');
    await press('Save cost and price');
    expect(await screen.findByText(/It may still have been saved/)).toBeOnTheScreen();
    expect(saves).toBe(1);
    expect(asked).toHaveLength(1);

    const askedAgain = answerQuestions(false);
    await press('Save cost and price');
    await waitFor(() => expect(askedAgain).toHaveLength(1));
    expect(askedAgain[0]?.title).toBe('Sell Pearl Ring at Rs 3,500?');
    expect(saves).toBe(1);
  });

  it('gives a product without one its SKU, with the usual costs of its kind', async () => {
    const sent = serve();
    await open();
    await press(/^Rose Bracelet/);
    expect(await screen.findByLabelText('SKU')).toHaveDisplayValue('BRC001');
    expect(screen.getByLabelText('Packaging')).toHaveDisplayValue('600');
    await press('Rings');
    expect(await screen.findByLabelText('SKU')).toHaveDisplayValue('RNG002');
    expect(screen.getByLabelText('Packaging')).toHaveDisplayValue('300');
    await type('You pay for one', '900');
    await press('Save cost');

    expect(await button(/^Rose Bracelet, RNG002/)).toBeOnTheScreen();
    expect(sent[0]).toMatchObject({
      path: '/api/costing/items/RNG002',
      body: { productId: '7003' },
    });
  });

  it('lets the same SKU be sent again after a try that may have worked', async () => {
    const fake = createFakeCosting();
    const all = fake('GET', '/api/costing', {})!.body as { skus: string[] };
    let tries = 0;
    server.use(
      // The server keeps the cost before it tells Shopify, which then fails.
      get('/api/costing', () =>
        HttpResponse.json({ ...all, skus: tries ? [...all.skus, 'BRC001'] : all.skus }),
      ),
      put('/api/costing/items/BRC001', () => {
        tries += 1;
        return HttpResponse.json({ error: 'Something went wrong' }, { status: 500 });
      }),
    );
    await open('/costing/p%3A7003');
    await type('You pay for one', '900');
    await press('Save cost');
    expect(await screen.findByText(/It may still have been saved/)).toBeOnTheScreen();
    await press('Save cost');
    await waitFor(() => expect(tries).toBe(2));
  });

  it('says what is wrong before anything is sent', async () => {
    const sent = serve();
    await open('/costing/p%3A7003');
    await type('SKU', 'RNG001');
    await type('Packaging', 'much');
    await type('Own markup (optional)', '0.5');
    await press('Save cost');
    expect(await screen.findByText(/^RNG001 is already used/)).toBeOnTheScreen();
    expect(screen.getByText('Enter what you pay for it')).toBeOnTheScreen();
    expect(screen.getByText('Enter an amount, or nothing')).toBeOnTheScreen();
    expect(screen.getByText(/^Enter 1 to 20/)).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  it('wants a price before the sale that is above the price', async () => {
    const sent = serve();
    await open('/costing/RNG001');
    await fireEvent(await screen.findByLabelText('Also change the price'), 'valueChange', true);
    await type('Price before the sale (optional)', '3000');
    await press('Save cost and price');
    expect(await screen.findByText('Enter more than the price, or nothing')).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  it("shows the server's refusal, and keeps what was typed", async () => {
    serve();
    const error = 'That product is no longer in Shopify';
    server.use(put('/api/costing/items/RNG001', reply({ error }, 400)));
    await open('/costing/RNG001');
    await type('You pay for one', '900');
    await press('Save cost');
    expect(await screen.findByText(error)).toBeOnTheScreen();
    expect(screen.getByLabelText('You pay for one')).toHaveDisplayValue('900');
  });

  it('removes a cost once that is confirmed', async () => {
    const sent = serve();
    const asked = answerQuestions(true);
    await open('/costing/RNG001');
    await press('Remove cost');
    expect(await button('Pearl Ring, RNG001, Rs 2,500, No cost yet')).toBeOnTheScreen();
    expect(asked[0]?.destructive).toBe(true);
    expect(sent).toEqual([{ method: 'DELETE', path: '/api/costing/items/RNG001', body: {} }]);
  });

  it('removes it without asking about what was typed', async () => {
    serve();
    const asked = answerQuestions(true);
    await open('/costing/RNG001');
    await type('You pay for one', '900');
    await press('Remove cost');
    expect(await button('Pearl Ring, RNG001, Rs 2,500, No cost yet')).toBeOnTheScreen();
    expect(asked).toHaveLength(1);
  });

  it('does not replace what someone else saved meanwhile without saying so', async () => {
    const sent = serve();
    const elsewhere = createFakeCosting();
    let reads = 0;
    await open('/costing/RNG001');
    await type('Note (optional)', 'From the market');
    const body = { purchase: 1100, packaging: 300, shipping: 245, extras: { card: 100 } };
    elsewhere('PUT', '/api/costing/items/RNG001', { ...body, markup: null, note: '' });
    server.use(
      get('/api/costing', () => {
        reads += 1;
        return HttpResponse.json(elsewhere('GET', '/api/costing', {})!.body as JsonBodyType);
      }),
    );
    await act(() => focusManager.setFocused(false));
    await act(() => focusManager.setFocused(true));
    await waitFor(() => expect(reads).toBe(1));
    await act(() => jest.advanceTimersByTimeAsync(10));
    await press('Save cost');
    expect(await screen.findByText(/^This cost was changed meanwhile/)).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await press('Save cost');
    await waitFor(() => expect(sent).toHaveLength(1));
  });

  it('says so when Shopify was not told', async () => {
    serve();
    server.use(put('/api/costing/items/RNG001', reply({ updatedVariants: 0 })));
    await open('/costing/RNG001');
    await type('You pay for one', '900');
    await press('Save cost');
    expect(await screen.findByText(/but Shopify was not changed/)).toBeOnTheScreen();
  });

  it('takes something that costs nothing to buy', async () => {
    const sent = serve();
    await open('/costing/RNG001');
    await type('You pay for one', '0');
    // 645 × 2.5
    expect(await screen.findByLabelText('Suggested price: Rs 1,599')).toBeOnTheScreen();
    await press('Save cost');
    await waitFor(() => expect(sent[0]?.body).toMatchObject({ purchase: 0 }));
  });

  it('says which SKUs cannot have a cost', async () => {
    const all = createFakeCosting()('GET', '/api/costing', {})!.body as { rows: object[] };
    const row = { ...all.rows[0], key: 'RING 01', sku: 'RING 01', item: null, calc: null };
    server.use(get('/api/costing', reply({ ...all, rows: [row] } as JsonBodyType)));
    await open('/costing/RING%2001');
    expect(await screen.findByText('RING 01 cannot have a cost')).toBeOnTheScreen();
  });

  it('gives no one SKU to several variants', async () => {
    const all = createFakeCosting()('GET', '/api/costing', {})!.body as { rows: object[] };
    const variants = [{ id: '1' }, { id: '2' }, { id: '3' }];
    const row = { ...all.rows[2], variants };
    server.use(get('/api/costing', reply({ ...all, rows: [row] } as JsonBodyType)));
    await open('/costing/p%3A7003');
    expect(await screen.findByText('Each variant needs its own SKU')).toBeOnTheScreen();
    expect(screen.getByText(/^Rose Bracelet has 3 variants/)).toBeOnTheScreen();
    expect(screen.queryByLabelText('SKU')).not.toBeOnTheScreen();
  });

  it('keeps Save under the thumb, and Remove cost in the page', async () => {
    serve();
    await open('/costing/RNG001');
    const bar = await screen.findByTestId('bottom-bar');
    expect(bar).toContainElement(await button('Save cost'));
    expect(bar).not.toContainElement(await button('Remove cost'));
  });

  it('says so when the product is gone', async () => {
    serve();
    await open('/costing/GONE1');
    expect(await screen.findByText('Product not found')).toBeOnTheScreen();
  });
});

describe('pricing something new', () => {
  it('goes by the usual costs of its kind', async () => {
    serve();
    await open();
    await press('Try a price');
    expect(await screen.findByText(/^Enter what you pay for it to see/)).toBeOnTheScreen();
    await type('You pay for one', '850');
    expect(await screen.findByLabelText('Suggested price: Rs 3,799')).toBeOnTheScreen();
    await press('Bracelets');
    // 1,795 × 2
    expect(await screen.findByLabelText('Suggested price: Rs 3,599')).toBeOnTheScreen();
  });
});

describe('the pricing rules', () => {
  it('saves markups, a new cost and a new kind', async () => {
    const sent = serve();
    await open();
    await press('Pricing rules');
    await type('Sells for this many times its cost, up to 1700', '3');
    await press('Add a cost');
    await fireEvent.changeText(await screen.findByTestId('cost-name-1'), 'Gift box');
    await press('Add a kind');
    await fireEvent.changeText(await screen.findByTestId('category-label'), 'Watches');
    await fireEvent.changeText(screen.getByTestId('category-prefix'), 'whs');
    await type('Gift box', '40');
    await press('Save rules');

    expect(await button(/^Pearl Ring/)).toBeOnTheScreen();
    const { tiers, costFields, categories } = sent[0]!.body as Record<string, object[]>;
    expect(tiers).toEqual([
      { upTo: 1700, markup: 3 },
      { upTo: 2700, markup: 2 },
      { upTo: null, markup: 1.8 },
    ]);
    const [card, gift] = costFields as { key: string }[];
    expect(card).toEqual({ key: 'card', label: 'Message card', lostOnReturn: true });
    expect(gift).toEqual({
      key: expect.stringMatching(/^[a-z][a-z0-9]+$/),
      label: 'Gift box',
      lostOnReturn: true,
    });
    expect(categories?.[0]).toMatchObject({ prefix: 'RNG', extras: { card: 100, [gift!.key]: 0 } });
    expect(categories?.[2]).toEqual({
      prefix: 'WHS',
      label: 'Watches',
      type: 'Watches',
      packaging: 0,
      shipping: 0,
      extras: { card: 0, [gift!.key]: 40 },
    });
  });

  it('takes a cost out of every product once that is confirmed', async () => {
    const sent = serve();
    const asked = answerQuestions(false);
    await open('/costing/rules');
    await press('Take out Message card');
    await press('Save rules');
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatchObject({
      title: 'Take Message card out of every product?',
      text: 'Their costs and suggested prices drop by it.',
      destructive: true,
    });
    expect(sent).toEqual([]);

    answerQuestions(true);
    await press('Save rules');
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.body).toMatchObject({ costFields: [], categories: [{ extras: {} }, {}] });
  });

  it('wants each kind to have its own prefix', async () => {
    const sent = serve();
    await open('/costing/rules');
    await press('Add a kind');
    await fireEvent.changeText(await screen.findByTestId('category-label'), 'Rings again');
    await fireEvent.changeText(screen.getByTestId('category-prefix'), ' rng ');
    await press('Save rules');
    expect(await screen.findByText('RNG is used by Rings. Enter another')).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  it('keeps Save rules under the thumb', async () => {
    serve();
    await open('/costing/rules');
    expect(await screen.findByTestId('bottom-bar')).toContainElement(await button('Save rules'));
  });

  it('opens the kind that is not right yet', async () => {
    const sent = serve();
    await open('/costing/rules');
    await press('Add a kind');
    await screen.findByTestId('category-label');
    await press('New kind');
    await waitFor(() => expect(screen.queryByTestId('category-label')).toBeNull());
    await type('Costs up to', '');
    await press('Save rules');
    expect(await screen.findByText(/^Enter 2 to 5 letters/)).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });
});
