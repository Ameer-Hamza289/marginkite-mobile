import { HttpResponse } from 'msw';

import { type Question, questions } from '@/shared/ui';

import { fireEvent, openApp, screen, waitFor } from './support/app';
import { staysBelowTheScroll } from './support/layout';
import { button, press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { get, post, put, quietBusiness, remove, server } from './support/server';

const mockSpinners = jest.fn();
jest.mock('react-native/Libraries/Components/RefreshControl/RefreshControl', () => ({
  __esModule: true,
  default: ({ refreshing, children }: { refreshing: boolean; children: React.ReactNode }) => {
    mockSpinners(refreshing);
    return children;
  },
}));

const id = '11111111-1111-4111-8111-111111111111';
const bag = {
  id,
  name: 'Mailer bag',
  onHand: 40,
  unitCost: 3.5,
  lowAt: 50,
  usePer: 'parcel',
  qtyPer: 1,
  matchSkus: '',
  backOnReturn: false,
  used30: 240,
  daysLeft: 5 as number | null,
  low: true,
  value: 140,
};
const box = {
  ...bag,
  id: 'b',
  name: 'Gift box',
  onHand: 320,
  daysLeft: null,
  low: false,
  value: 60,
};
const at = '2026-01-10T08:00:00.000Z';
const moves = [
  { kind: 'use', qty: -1, balance: 40, order: '#1037', tracking: 'PX-1', at },
  { kind: 'restock', qty: 200, balance: 41, unitCost: 3.5, note: 'From the market', at },
  { kind: 'count', qty: -2.5, balance: -159, note: 'Counted', at },
];

type Sent = { body: unknown; id: string | null };

/** The server's supplies. What is sent to it is kept, and `answer` replies. */
function shop(all: object[] = [bag, box]) {
  const held = {
    all,
    sent: [] as Sent[],
    answer: (): Response => HttpResponse.json({ id }),
  };
  const change = async ({ request }: { request: Request }) => {
    const body: unknown = await request.json();
    held.sent.push({ body, id: request.headers.get('Idempotency-Key') });
    return held.answer() as never;
  };
  server.use(
    get('/api/supplies', () => HttpResponse.json({ supplies: held.all })),
    get(`/api/supplies/${id}/history`, () => HttpResponse.json({ moves })),
    post('/api/supplies', change),
    put(`/api/supplies/${id}`, change),
    remove(`/api/supplies/${id}`, change),
    post(`/api/supplies/${id}/restock`, change),
    post(`/api/supplies/${id}/count`, change),
  );
  return held;
}

async function open(path: string) {
  savedItems.set('marginkite.session', 'tok-1');
  await openApp(path);
}
const type = async (label: string, typed: string) =>
  fireEvent.changeText(await screen.findByLabelText(label), typed);
const save = () => screen.getByTestId('restock-save');
const broken = () => HttpResponse.json({ error: 'Broken' }, { status: 500 });

describe('the supplies', () => {
  it('open from the Business tab and say what is running out', async () => {
    server.use(...quietBusiness);
    shop();
    await open('/business');
    await press(/^Packing supplies/);

    expect(await screen.findByText('In stock')).toBeOnTheScreen();

    expect(await button('Mailer bag, Lasts about 5 days, 40, Running low')).toBeOnTheScreen();
    expect(await button('Gift box, Not used in the last 30 days, 320')).toBeOnTheScreen();
    expect(screen.getByLabelText('Worth: Rs 200')).toBeOnTheScreen();
  });

  it.each([
    [4.6, 'Lasts about 4 days'],
    [1.9, 'Lasts about 1 day'],
  ])('say a stock that lasts %s days in whole days', async (daysLeft, words) => {
    shop([{ ...bag, daysLeft, low: false }]);
    await open('/supplies');
    expect(await button(new RegExp(`^Mailer bag, ${words}, 40`))).toBeOnTheScreen();
  });

  it('offer to add the first one', async () => {
    shop([]);
    await open('/supplies');
    expect(await screen.findByText('No packing supplies yet')).toBeOnTheScreen();
    await press('Add supply');
    expect(await screen.findByLabelText('How many you have now')).toBeOnTheScreen();
  });
});

describe('one supply', () => {
  it('says how it is used and what changed its count', async () => {
    shop([{ ...bag, usePer: 'item', matchSkus: 'TJ-EAR', backOnReturn: true }]);
    await open(`/supplies/${id}`);

    expect(await screen.findByLabelText('In stock: 40')).toBeOnTheScreen();
    expect(screen.getByLabelText('Each costs: Rs 3.5')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Uses 1 per item, for SKUs starting with TJ-EAR. Comes back when a parcel is returned.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Parcel booked #1037, .*-1, 40 left$/)).toBeOnTheScreen();
    expect(
      screen.getByLabelText(/^Added stock, .*From the market · Rs 3.5 each, \+200, 41 left$/),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Counted, [^·]*, -2.5, -159 left$/)).toBeOnTheScreen();
  });

  it('is removed only after a yes', async () => {
    const held = shop();
    held.answer = () => HttpResponse.json({ ok: true });
    const asked: Question[] = [];
    const answers = [false, true];
    jest.spyOn(questions, 'ask').mockImplementation(async (question) => {
      asked.push(question);
      return answers.shift()!;
    });
    await open(`/supplies/${id}`);
    await press('Remove');
    expect(held.sent).toHaveLength(0);
    held.all = [box];
    await press('Remove');

    expect(await button(/^Gift box/)).toBeOnTheScreen();
    expect(screen.queryByText('Mailer bag')).not.toBeOnTheScreen();
    expect(asked[0]?.title).toBe('Remove Mailer bag?');
    expect(held.sent).toHaveLength(1);
  });

  it('says so when it is gone, and leads back to the list', async () => {
    shop([box]);
    await open(`/supplies/${id}`);
    expect(await screen.findByText('Supply not found')).toBeOnTheScreen();
    await press('Back to supplies');
    expect(await button(/^Gift box/)).toBeOnTheScreen();
  });
});

describe('adding stock', () => {
  const page = `/supplies/${id}/restock`;

  it('sends what was bought and returns to the supply with its new count', async () => {
    const held = shop();
    await open(`/supplies/${id}`);
    await press('Add stock');
    await type('How many you bought', '1,000');
    await type('Price of each (optional)', '3.25');
    await type('Note (optional)', ' From the market ');
    held.all = [{ ...bag, onHand: 1040 }];
    await fireEvent.press(screen.getAllByRole('button', { name: 'Add stock' }).at(-1)!);

    expect(await screen.findByLabelText('In stock: 1,040')).toBeOnTheScreen();
    expect(held.sent).toEqual([
      { body: { qty: 1000, unitCost: 3.25, note: 'From the market' }, id: expect.any(String) },
    ]);
    // A spinner that starts on the page that closes ends the app on Android.
    expect(mockSpinners).toHaveBeenCalled();
    expect(mockSpinners).not.toHaveBeenCalledWith(true);
  });

  it('goes back to the supply at once, while it is read again', async () => {
    const held = shop();
    await open(`/supplies/${id}`);
    await press('Add stock');
    await type('How many you bought', '100');
    let answerRead = () => {};
    const slowRead = () =>
      new Promise<Response>((done) => {
        answerRead = () => done(HttpResponse.json({ supplies: held.all }));
      });
    server.use(get('/api/supplies', slowRead as never));
    await fireEvent.press(save());

    await waitFor(() => expect(screen.queryByTestId('restock-save')).not.toBeOnTheScreen());
    expect(screen.getByLabelText('In stock: 40')).toBeOnTheScreen();
    held.all = [{ ...bag, onHand: 140 }];
    answerRead();
    expect(await screen.findByLabelText('In stock: 140')).toBeOnTheScreen();
  });

  it.each([
    ['', '', 'Enter how many, such as 100'],
    ['0', '', 'Enter how many, such as 100'],
    ['5', 'x', 'Enter a price, such as 3.50, or nothing'],
  ])('does not send "%s" at "%s"', async (qty, price, problem) => {
    const held = shop();
    await open(page);
    await type('How many you bought', qty);
    await type('Price of each (optional)', price);
    await press('Add stock');

    expect(await screen.findByText(problem)).toBeOnTheScreen();
    expect(held.sent).toHaveLength(0);
  });

  it.each([
    ['the connection dropped', () => HttpResponse.error()],
    ['the server broke', broken],
  ])(
    'tries the same again with the same id when %s, and something else with another',
    async (_, fail) => {
      const held = shop();
      held.answer = fail;
      await open(page);
      const tryIt = async (count: number) => {
        await waitFor(() => expect(save()).toBeEnabled());
        await fireEvent.press(save());
        await waitFor(() => expect(held.sent).toHaveLength(count));
      };
      await type('How many you bought', '100');
      await tryIt(1);
      expect(
        await screen.findByText(/may still have been saved. Check the count/),
      ).toBeOnTheScreen();
      await tryIt(2);
      await type('How many you bought', '200');
      await tryIt(3);

      const ids = held.sent.map((sent) => sent.id);
      expect(ids[1]).toBe(ids[0]);
      expect(ids[2]).not.toBe(ids[0]);
    },
  );

  it('gets a new id after a refusal, which the server would only repeat', async () => {
    const held = shop();
    held.answer = () => HttpResponse.json({ error: 'Too much' }, { status: 400 });
    await open(page);
    await type('How many you bought', '100');
    await press('Add stock');
    await screen.findByText('Too much');
    await press('Add stock');
    await waitFor(() => expect(held.sent).toHaveLength(2));
    expect(held.sent[1]?.id).not.toBe(held.sent[0]?.id);
  });

  it('asks before what was typed is lost, and while it is being saved', async () => {
    const held = shop();
    let finish = () => {};
    held.answer = () =>
      new Promise<Response>((done) => (finish = () => done(HttpResponse.json({ id })))) as never;
    const asked: string[] = [];
    jest.spyOn(questions, 'ask').mockImplementation(async ({ title }) => {
      asked.push(title);
      return false;
    });
    await open(`/supplies/${id}`);
    await press('Add stock');
    await type('How many you bought', '100');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Back' }).at(-1)!);
    await fireEvent.press(save());
    await waitFor(() => expect(held.sent).toHaveLength(1));
    await fireEvent.press(screen.getAllByRole('button', { name: 'Back' }).at(-1)!);
    expect(asked).toEqual(['Discard what you typed?', 'Leave while it is being saved?']);

    finish();
    await waitFor(() => expect(screen.queryByTestId('restock-save')).not.toBeOnTheScreen());
  });
});

const failures = [
  ['the connection dropped', () => HttpResponse.error()],
  ['the server broke', broken],
] as const;

describe('correcting the count', () => {
  const page = `/supplies/${id}/count`;

  it('sends what was counted, also none', async () => {
    const held = shop();
    await open(page);
    await press('Save count');
    expect(await screen.findByText('Enter how many you counted, such as 80')).toBeOnTheScreen();
    await type('How many you counted', '0');
    await press('Save count');

    await waitFor(() => expect(held.sent[0]?.body).toEqual({ count: 0, note: '' }));
  });

  it('says how far the typed count is from what MarginKite thinks', async () => {
    shop();
    await open(page);
    expect(await screen.findByLabelText('How many you counted')).toBeOnTheScreen();
    expect(screen.queryByText(/than MarginKite thinks/)).not.toBeOnTheScreen();
    await type('How many you counted', '15');
    expect(screen.getByText('That is 25 fewer than MarginKite thinks.')).toBeOnTheScreen();
    await type('How many you counted', '42.5');
    expect(screen.getByText('That is 2.5 more than MarginKite thinks.')).toBeOnTheScreen();
    await type('How many you counted', '40');
    expect(screen.getByText('That is what MarginKite thinks too.')).toBeOnTheScreen();
    await type('How many you counted', 'eighty');
    expect(screen.queryByText(/MarginKite thinks too|than MarginKite/)).not.toBeOnTheScreen();
  });

  it.each(failures)('takes it as saved when %s but the count arrived', async (_, fail) => {
    const held = shop();
    held.answer = () => {
      held.all = [{ ...bag, onHand: 80 }];
      return fail();
    };
    await open(`/supplies/${id}`);
    await press('Correct the count');
    await type('How many you counted', '80');
    await press('Save count');

    expect(await screen.findByLabelText('In stock: 80')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save count' })).not.toBeOnTheScreen();
    expect(held.sent).toHaveLength(1);
  });

  it.each(failures)('asks to check the count when %s and it did not arrive', async (_, fail) => {
    const held = shop();
    held.answer = fail;
    await open(page);
    await type('How many you counted', '80');
    await press('Save count');

    expect(
      await screen.findByText(/may still have been saved. Check the count of this supply/),
    ).toBeOnTheScreen();
    expect(held.sent).toHaveLength(1);
  });

  it('cannot tell from a count that was already right', async () => {
    const held = shop();
    held.answer = broken;
    await open(page);
    await type('How many you counted', '40');
    await press('Save count');

    expect(await screen.findByText(/may still have been saved/)).toBeOnTheScreen();
    expect(held.sent).toHaveLength(1);
  });
});

it.each(failures)('says to look at the list when removing fails as %s', async (_, fail) => {
  const held = shop();
  held.answer = fail;
  jest.spyOn(questions, 'ask').mockResolvedValue(true);
  await open(`/supplies/${id}`);
  await press('Remove');

  expect(
    await screen.findByText(/may still have been saved. Go back to the list to see whether/),
  ).toBeOnTheScreen();
  expect(screen.getByLabelText('In stock: 40')).toBeOnTheScreen();
  expect(held.sent).toHaveLength(1);
});

it.each([
  ['/supplies/new', 'Add supply'],
  [`/supplies/${id}/edit`, 'Save'],
  [`/supplies/${id}`, 'Add stock'],
])('keeps the next step of %s under the thumb', async (path, label) => {
  shop();
  await open(path);
  expect(await staysBelowTheScroll(label)).toBe(true);
});

describe('the form', () => {
  it('adds a supply with everything about it', async () => {
    const held = shop([]);
    await open('/supplies/new');
    await type('Name', 'Ring pouch');
    await type('How many you have now', '500');
    await type('Warn me at (optional)', '50');
    await press('Per item in the parcel');
    await type('How many each time', '2');
    await type('Only for SKUs starting with (optional)', 'TJ-RNG');
    await fireEvent(
      screen.getByLabelText('Comes back when a parcel is returned'),
      'valueChange',
      true,
    );
    await press('Add supply');

    await waitFor(() => expect(held.sent).toHaveLength(1));
    expect(held.sent[0]).toEqual({
      body: {
        name: 'Ring pouch',
        onHand: 500,
        usePer: 'item',
        qtyPer: 2,
        matchSkus: 'TJ-RNG',
        unitCost: 0,
        lowAt: 50,
        backOnReturn: true,
      },
      id: expect.any(String),
    });
  });

  it('marks what is missing', async () => {
    const held = shop([]);
    await open('/supplies/new');
    await type('Each costs (optional)', 'cheap');
    await press('Add supply');

    expect(await screen.findByText('Enter a name, such as Mailer bag')).toBeOnTheScreen();
    expect(screen.getByText('Enter how many you have, such as 100')).toBeOnTheScreen();
    expect(screen.getByText('Enter a price, such as 3.50, or nothing')).toBeOnTheScreen();
    expect(held.sent).toHaveLength(0);
  });

  it('edits a supply without touching its count, and shows a refusal', async () => {
    const held = shop();
    const taken = 'A supply with this name already exists';
    held.answer = () => HttpResponse.json({ error: taken }, { status: 400 });
    await open(`/supplies/${id}/edit`);
    await type('Name', 'Gift box');
    expect(screen.queryByLabelText('How many you have now')).not.toBeOnTheScreen();
    await press('Save');

    expect(await screen.findByText(taken)).toBeOnTheScreen();
    // What was not edited is left out: someone else may have changed it.
    expect(held.sent[0]?.body).toEqual({ name: 'Gift box' });
  });

  it('sends a field again that was put back after an unclear save', async () => {
    const held = shop();
    held.answer = broken;
    await open(`/supplies/${id}/edit`);
    await type('Each costs (optional)', '35');
    await press('Save');
    await screen.findByText(/may still have been saved/);
    await type('Each costs (optional)', '3.5');
    held.answer = () => HttpResponse.json({ id });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled());
    await press('Save');

    expect(await screen.findByLabelText('In stock: 40')).toBeOnTheScreen();
    expect(held.sent.map(({ body }) => body)).toEqual([{ unitCost: 35 }, { unitCost: 3.5 }]);
  });

  it('sends nothing when nothing was changed', async () => {
    const held = shop();
    await open(`/supplies/${id}/edit`);
    await press('Save');
    expect(await screen.findByLabelText('In stock: 40')).toBeOnTheScreen();
    expect(held.sent).toEqual([]);
  });
});
