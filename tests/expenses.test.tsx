import { HttpResponse } from 'msw';

import { type Question, questions } from '@/shared/ui';

import { fireEvent, openApp, screen, waitFor } from './support/app';
import { staysBelowTheScroll } from './support/layout';
import { button, press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { get, post, put, quietBusiness, remove, server } from './support/server';

const plain = { note: '', repeat: null };
const lunch = {
  ...plain,
  id: 'e1',
  date: '2026-01-12',
  item: 'Tape',
  category: 'Packaging',
  amount: 1500,
};
const rent = {
  ...plain,
  id: 'rent',
  date: '2025-11-01',
  item: 'Shop rent',
  category: 'Other',
  amount: 25_000,
  repeat: { every: 'month', until: null },
};
const rentDay = (month: string) => ({
  ...rent,
  id: `rent@${month}-01`,
  seriesId: 'rent',
  start: rent.date,
  date: `${month}-01`,
});
const ads = {
  id: 'meta-2026-01',
  date: '2026-01-15',
  item: 'Meta ad spend',
  category: 'Meta Ads',
  amount: 9000,
  auto: true,
  note: 'From Meta Ads Manager',
};
const typedAds = {
  ...plain,
  id: 'e2',
  date: '2026-01-03',
  item: 'Boost',
  category: 'Meta Ads',
  amount: 700,
  superseded: true,
};
const all = {
  items: [ads, lunch, typedAds, rentDay('2026-01'), rentDay('2025-12'), rentDay('2025-11')],
  sample: false,
  recurring: [{ ...rent, next: '2026-02-01' as string | null, ended: false }],
  categories: ['Stock purchase', 'Packaging', 'Meta Ads', 'Other'],
  months: ['2026-01', '2025-12', '2025-11'],
  sales: {
    '2026-01': { amount: 30_000, orders: 1 },
    '2025-12': { amount: 90_000, orders: 40 },
  } as Record<string, { amount: number; orders: number }> | null,
  salesError: null,
  metaConnected: true,
  metaError: null as string | null,
};

type Sent = { method: string; path: string; body: unknown; id: string | null };

/** The server's expenses. What is sent is kept, and `answer` replies. */
function books(changes: Partial<typeof all> = {}) {
  const held = {
    now: { ...all, ...changes },
    sent: [] as Sent[],
    answer: (): Response => HttpResponse.json({ id: 'e1', ok: true }),
  };
  const change = async ({ request }: { request: Request }) => {
    held.sent.push({
      method: request.method,
      path: new URL(request.url).pathname,
      body: await request.json(),
      id: request.headers.get('Idempotency-Key'),
    });
    return held.answer() as never;
  };
  server.use(
    get('/api/expenses', () => HttpResponse.json(held.now)),
    post('/api/expenses', change),
    put('/api/expenses/:id', change),
    remove('/api/expenses/:id', change),
    post('/api/expenses/:id/stop', change),
  );
  return held;
}

async function open(path: string) {
  savedItems.set('marginkite.session', 'tok-1');
  await openApp(path);
}
const type = async (label: string, typed: string) =>
  fireEvent.changeText(await screen.findByLabelText(label), typed);

function answerQuestions(answer: boolean) {
  const asked: Question[] = [];
  jest.spyOn(questions, 'ask').mockImplementation(async (question) => {
    asked.push(question);
    return answer;
  });
  return asked;
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-01-15T09:00:00Z') });
});

describe('the expenses', () => {
  it('show this month next to its sales, without counting ad spend twice', async () => {
    server.use(...quietBusiness);
    books();
    await open('/business');
    await press(/^Expenses/);

    expect(await screen.findByLabelText('Spent: Rs 35,500')).toBeOnTheScreen();
    expect(screen.getByLabelText('Sales, 1 order: Rs 30,000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Sales less expenses: −Rs 5,500')).toBeOnTheScreen();
    expect(screen.getByLabelText('Meta Ads: Rs 9,000')).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        'Boost, Jan 3, 2026 · Not counted: Meta reports this month by itself, Rs 700',
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Shop rent, Every month · Next on Feb 1, 2026, Rs 25,000'),
    ).toBeOnTheScreen();
  });

  it('count every entry under what it went to, also in a category no longer listed', async () => {
    const courier = { ...lunch, id: 'e3', item: 'Rider', category: 'Old courier', amount: 500 };
    books({ items: [...all.items, courier], categories: ['Packaging', 'Other'] });
    await open('/expenses');

    expect(await screen.findByLabelText('Spent: Rs 36,000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Other: Rs 25,000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Meta Ads: Rs 9,000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Packaging: Rs 1,500')).toBeOnTheScreen();
    expect(screen.getByLabelText('Old courier: Rs 500')).toBeOnTheScreen();
  });

  it('lead to an earlier month, which also says when ad spend is missing', async () => {
    books({ metaError: 'Session has expired' });
    await open('/expenses');
    await press('December 2025, Sales Rs 90,000, Rs 25,000');
    expect(await screen.findByLabelText('Sales less expenses: Rs 65,000')).toBeOnTheScreen();
    expect(screen.getByText(/Ad spend from Meta is missing for now/)).toBeOnTheScreen();
  });

  it('cannot be opened when Meta reports them', async () => {
    books();
    await open('/expenses');
    expect(
      await screen.findByLabelText(
        'Meta ad spend, Jan 15, 2026 · Meta Ads · From Meta Ads, Rs 9,000',
      ),
    ).toBeDisabled();
  });

  it('say what Shopify and Meta did not answer, instead of showing zero', async () => {
    books({ sales: null, metaError: 'Session has expired' });
    await open('/expenses');
    expect(await screen.findByText('Shopify did not say what was sold.')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Ad spend from Meta is missing for now. Reconnect Meta on the web dashboard if this stays.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/Session has expired/)).not.toBeOnTheScreen();
  });

  it('offer to add the first one', async () => {
    books({ items: [], recurring: [] });
    await open('/expenses');
    await press('Add expense');
    expect(await screen.findByLabelText('What for')).toBeOnTheScreen();
  });
});

it.each([
  ['/expenses', 'Add expense'],
  ['/expenses/new', 'Add expense'],
  ['/expenses/rent', 'Save'],
])('keeps the next step of %s under the thumb', async (path, label) => {
  books();
  await open(path);
  expect(await staysBelowTheScroll(label)).toBe(true);
});

it('keeps the ways to end an expense in the page', async () => {
  books();
  await open('/expenses/rent');
  expect(await staysBelowTheScroll('Stop repeating')).toBe(false);
  expect(await staysBelowTheScroll('Delete')).toBe(false);
});

describe('adding an expense', () => {
  it('sends it once, dated in the store and not in the future', async () => {
    const held = books();
    await open('/expenses/new');
    await type('What for', ' Tape ');
    await type('Amount', '1,500');
    await press('Packaging');
    await press('Date: Jan 15, 2026');
    expect(screen.getByTestId('calendar')).toHaveTextContent('until 15');
    await fireEvent.press(screen.getByTestId('calendar'));
    await press('Done');
    expect(await button('Date: Jan 5, 2026')).toBeOnTheScreen();
    await press('Add expense');

    expect(await screen.findByLabelText('Spent: Rs 35,500')).toBeOnTheScreen();
    expect(held.sent).toEqual([
      {
        method: 'POST',
        path: '/api/expenses',
        body: {
          date: '2026-01-05',
          item: 'Tape',
          category: 'Packaging',
          amount: 1500,
          note: '',
          repeat: null,
        },
        id: expect.any(String),
      },
    ]);
  });

  it('can repeat, also from a later day, until a last date', async () => {
    const held = books();
    await open('/expenses/new');
    await type('What for', 'Packer salary');
    await type('Amount', '30000');
    await press('Every month');
    await press('First date: Jan 15, 2026');
    expect(screen.getByTestId('calendar')).toHaveTextContent('any day');
    await fireEvent.press(screen.getByTestId('calendar'));
    await press('Done');
    await press('Last date (optional): Keeps going');
    // The calendar shows a day from the start, so the field has it too.
    expect(await button('Last date (optional): Jan 5, 2026')).toBeOnTheScreen();
    await press('No last date');
    expect(await button('Last date (optional): Keeps going')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('calendar'));
    await press('Add expense');

    await waitFor(() => expect(held.sent).toHaveLength(1));
    expect(held.sent[0]?.body).toMatchObject({
      date: '2026-01-05',
      repeat: { every: 'month', until: '2026-01-05' },
    });
  });

  it('keeps going when the last date is opened and closed without a pick', async () => {
    const held = books();
    await open('/expenses/new');
    await type('What for', 'Packer salary');
    await type('Amount', '30000');
    await press('Every month');
    await press('Last date (optional): Keeps going');
    expect(await button('Last date (optional): Jan 15, 2026')).toBeOnTheScreen();
    await press('Done');
    expect(await button('Last date (optional): Keeps going')).toBeOnTheScreen();
    await press('Last date (optional): Keeps going');
    await press('Last date (optional): Jan 15, 2026');
    expect(await button('Last date (optional): Keeps going')).toBeOnTheScreen();
    await press('Add expense');

    await waitFor(() => expect(held.sent).toHaveLength(1));
    expect(held.sent[0]?.body).toMatchObject({ repeat: { every: 'month', until: null } });
  });

  it('keeps a first date that was opened and closed without a pick', async () => {
    books();
    await open('/expenses/new');
    await press('Every month');
    await press('First date: Jan 15, 2026');
    await press('Done');
    expect(await button('First date: Jan 15, 2026')).toBeOnTheScreen();
  });

  it('marks what is missing', async () => {
    const held = books();
    await open('/expenses/new');
    await type('Amount', '0');
    await press('Add expense');
    expect(await screen.findByText('Enter what it was for, such as Shop rent')).toBeOnTheScreen();
    expect(screen.getByText('Enter an amount, such as 2500')).toBeOnTheScreen();
    expect(held.sent).toEqual([]);
  });

  it('keeps the id when nobody knows whether it was saved', async () => {
    const held = books();
    held.answer = () => HttpResponse.error();
    await open('/expenses/new');
    await type('What for', 'Tape');
    await type('Amount', '1500');
    await press('Add expense');
    expect(
      await screen.findByText(/may still have been saved. Go back to the list/),
    ).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByTestId('expense-save')).toBeEnabled());
    await press('Add expense');
    await waitFor(() => expect(held.sent).toHaveLength(2));
    expect(held.sent[1]?.id).toBe(held.sent[0]?.id);
  });

  it('explains why ads usually need not be typed', async () => {
    books();
    await open('/expenses/new');
    await press('Meta Ads');
    expect(screen.getByText(/already read from your ad account/)).toBeOnTheScreen();
  });
});

describe('one expense', () => {
  it('saves a change to a repeating one from this month on', async () => {
    const held = books();
    await open('/expenses');
    await press(/^Shop rent, Every month/);
    expect(await button('From Jan 1, 2026 on')).toBeSelected();
    expect(screen.queryByLabelText(/^First date/)).not.toBeOnTheScreen();
    // The server would move it to a day that is still to come.
    expect(screen.queryByRole('button', { name: 'One time' })).not.toBeOnTheScreen();
    await type('Amount', '27000');
    await press('Save');

    await waitFor(() => expect(held.sent).toHaveLength(1));
    expect(held.sent[0]).toMatchObject({
      method: 'PUT',
      path: '/api/expenses/rent',
      body: { amount: 27_000, scope: 'future', repeat: { every: 'month', until: null } },
    });
  });

  it('can change every date instead', async () => {
    const held = books();
    await open('/expenses/rent');
    await press('Every date, also earlier months');
    expect(await button('First date: Nov 1, 2025')).toBeOnTheScreen();
    await press('Save');
    await waitFor(() => expect(held.sent[0]?.body).toMatchObject({ scope: 'all' }));
  });

  it.each([
    ['happened once', 'e1', all.recurring],
    [
      'was stopped long ago',
      'rent',
      [{ ...rent, repeat: { every: 'month', until: '2025-12-31' }, next: null, ended: true }],
    ],
  ])('changes as a whole when it %s', async (_, id, recurring) => {
    const items = all.items.filter(({ id: day }) => day !== 'rent@2026-01-01');
    const held = books({ items, recurring: recurring as never });
    await open(`/expenses/${id}`);
    await type('Amount', '1600');
    expect(screen.queryByText('Which dates to change')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Stop repeating' })).not.toBeOnTheScreen();
    await press('Save');
    await waitFor(() => expect(held.sent[0]?.body).toMatchObject({ scope: 'all', amount: 1600 }));
  });

  it("asks again before it replaces a colleague's change", async () => {
    const held = books();
    await open('/expenses/e1');
    await type('Note (optional)', 'For January');
    held.now = { ...held.now, items: [{ ...lunch, amount: 1800 }] };
    held.answer = () => HttpResponse.json({ error: 'Database is busy' }, { status: 500 });
    await press('Save');
    await screen.findByText(/Database is busy/);
    held.answer = () => HttpResponse.json({ id: 'e1' });
    await waitFor(() => expect(screen.getByTestId('expense-save')).toBeEnabled());
    await press('Save');

    expect(await screen.findByText(/was changed meanwhile/)).toBeOnTheScreen();
    expect(held.sent).toHaveLength(1);
    await press('Save');
    await waitFor(() => expect(held.sent).toHaveLength(2));
  });

  it.each([
    ['the connection dropped', () => HttpResponse.error()],
    ['the server broke', () => HttpResponse.json({ error: 'Busy' }, { status: 500 })],
  ])('takes its own save as done when %s but the server has it', async (_, fail) => {
    const held = books();
    await open('/expenses/e1');
    await type('Note (optional)', ' For January ');
    held.answer = () => {
      held.now = { ...held.now, items: [{ ...lunch, note: 'For January' }] };
      return fail();
    };
    await press('Save');
    await screen.findByText(/may still have been saved/);
    await waitFor(() => expect(screen.getByTestId('expense-save')).toBeEnabled());
    await press('Save');

    expect(await screen.findByLabelText('Spent: Rs 1,500')).toBeOnTheScreen();
    expect(screen.queryByText(/was changed meanwhile/)).not.toBeOnTheScreen();
    expect(held.sent).toHaveLength(1);
  });

  it('never changes the past when a change from this month on may have been saved already', async () => {
    const held = books();
    await open('/expenses/rent');
    await type('Amount', '27000');
    // The server split it in two, but its answer got lost.
    held.answer = () => {
      const past = { ...rent, repeat: { every: 'month', until: '2025-12-31' } };
      held.now = {
        ...held.now,
        items: [rentDay('2025-12'), rentDay('2025-11')],
        recurring: [{ ...past, next: null, ended: true }] as never,
      };
      return HttpResponse.error();
    };
    await press('Save');
    await screen.findByText(/may still have been saved/);

    for (let times = 0; times < 2; times += 1) {
      await waitFor(() => expect(screen.getByTestId('expense-save')).toBeEnabled());
      await press('Save');
      expect(await screen.findByText(/Open it from the list again/)).toBeOnTheScreen();
    }
    expect(held.sent).toHaveLength(1);
  });

  it('refuses a last date before the days it is for', async () => {
    const until = { every: 'month', until: '2025-12-20' };
    books({ recurring: [{ ...rent, repeat: until, next: null, ended: true }] as never });
    await open('/expenses/rent');
    await press('Save');
    expect(await screen.findByText('Pick Jan 1, 2026 or later')).toBeOnTheScreen();
  });

  it('says that stopping drops what was typed, and deletes what has not started', async () => {
    const later = { ...rent, date: '2026-03-01', next: '2026-03-01', ended: false };
    books({ recurring: [later] });
    const asked = answerQuestions(false);
    await open('/expenses/rent');
    await type('Amount', '27000');
    await press('Stop repeating');
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]?.text).toBe(
      'It has not started yet, so it is deleted. What you changed here is not saved.',
    );
  });

  it.each([
    ['Stop repeating', 'Stop Shop rent?', 'POST', '/api/expenses/rent/stop'],
    ['Delete', 'Delete this expense?', 'DELETE', '/api/expenses/rent'],
  ])('is ended with "%s" only after a yes', async (label, title, method, path) => {
    const held = books();
    const refused = answerQuestions(false);
    await open('/expenses/rent');
    await press(label);
    await waitFor(() => expect(refused).toHaveLength(1));
    expect(held.sent).toEqual([]);

    const asked = answerQuestions(true);
    held.now = { ...held.now, recurring: [], items: [lunch] };
    await press(label);

    expect(await screen.findByLabelText('Spent: Rs 1,500')).toBeOnTheScreen();
    expect(asked.map((question) => question.title)).toEqual([title]);
    expect(held.sent).toMatchObject([{ method, path }]);
  });

  it('says so when it is gone', async () => {
    books();
    await open('/expenses/other');
    expect(await screen.findByText('Expense not found')).toBeOnTheScreen();
  });
});
