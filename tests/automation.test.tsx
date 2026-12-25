import { focusManager } from '@tanstack/react-query';
import { HttpResponse, type JsonBodyType } from 'msw';

import { type Question, questions } from '@/shared/ui';

import { createFakeAutomation } from '../e2e/automation.ts';

import { act, fireEvent, openApp, screen, waitFor } from './support/app';
import { button, press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { get, me, meAs, post, put, reply, server } from './support/server';

type Sent = { path: string; body: Record<string, unknown> };

const courier = (id: string, name: string) => ({ id, name, connected: true, caps: {} });
const twoCouriers = [courier('postex', 'PostEx'), courier('tcs', 'TCS')];

/** The fake server of the phone tests, noting every change that arrives. */
function serve(role = 'owner', couriers = twoCouriers) {
  const answer = createFakeAutomation();
  const sent: Sent[] = [];
  const pass = async ({ request }: { request: Request }) => {
    const { method, url } = request;
    const { pathname } = new URL(url);
    const body = method === 'GET' ? {} : ((await request.json()) as Record<string, unknown>);
    if (method !== 'GET') sent.push({ path: pathname, body });
    const { status, body: said } = answer(method, pathname, body)!;
    return HttpResponse.json(said as JsonBodyType, { status });
  };
  server.use(
    get('/api/me', reply({ ...meAs(role), couriers })),
    get('/api/ops/service', pass),
    get('/api/ops/activity', pass),
    get('/api/approvals', pass),
    get('/api/postex/addresses', pass),
    put('/api/settings', pass),
    post('/api/ops/service/run', pass),
    post('/api/approvals/:id/:decision', pass),
  );
  return sent;
}

async function open(path = '/automation') {
  savedItems.set('marginkite.session', 'tok-1');
  await openApp(path);
}

const type = async (label: string, text: string) =>
  fireEvent.changeText(await screen.findByLabelText(label), text);
const flip = async (label: string, value: boolean) =>
  fireEvent(await screen.findByLabelText(label), 'valueChange', value);

function answerQuestions(yes: boolean) {
  const asked: Question[] = [];
  jest.spyOn(questions, 'ask').mockImplementation((question) => {
    asked.push(question);
    return Promise.resolve(yes);
  });
  return asked;
}

/** Has automatic booking on, as after switching it on in the app. */
async function switchOn() {
  await open('/automation/booking');
  await flip('Book confirmed orders', true);
  await press('Save');
  await screen.findByText('Confirmed orders are booked');
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-01-15T09:00:00Z') });
});
afterEach(async () => {
  jest.restoreAllMocks();
  await act(() => focusManager.setFocused(undefined));
});

describe('switching it on', () => {
  it('says what will happen, sends only that, and shows when the next check is', async () => {
    const sent = serve();
    const asked = answerQuestions(true);
    await switchOn();

    expect(asked).toHaveLength(1);
    expect(asked[0]!.text).toContain('orders tagged confirmed that have no parcel yet are booked');
    expect(asked[0]!.text).not.toContain('customer is told');
    expect(sent).toEqual([{ path: '/api/settings', body: { autoBook: true } }]);
    expect(screen.getByLabelText('Next check: In 4 min')).toBeOnTheScreen();
  });

  it('sends nothing when the question is answered with no', async () => {
    const sent = serve();
    answerQuestions(false);
    await open('/automation/booking');
    await flip('Book confirmed orders', true);
    await press('Save');
    expect(await button('Save')).toBeEnabled();
    expect(sent).toEqual([]);
  });

  it('offers no check while nothing is on', async () => {
    serve();
    await open();
    expect(await screen.findByText('Nothing is switched on')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Check now' })).not.toBeOnTheScreen();
  });
});

describe('a check right now', () => {
  it('asks first, as it books real parcels, and tells the result', async () => {
    const sent = serve();
    const asked = answerQuestions(true);
    await switchOn();
    await press('Check now');
    expect(
      await screen.findByLabelText('Result: 1 booked, 1 fulfilled, 1 to look at'),
    ).toBeOnTheScreen();
    expect(asked.at(-1)!.title).toBe('Check the orders now?');
    expect(sent.at(-1)!.path).toBe('/api/ops/service/run');
  });

  it('says that it may still be going on when the answer does not come', async () => {
    serve();
    answerQuestions(true);
    await switchOn();
    server.use(post('/api/ops/service/run', reply({ error: 'Something broke' }, 500)));
    await press('Check now');
    expect(await screen.findByText(/The check may still be going on/)).toBeOnTheScreen();
  });

  it('says so when nothing could be checked', async () => {
    serve();
    answerQuestions(true);
    await switchOn();
    server.use(post('/api/ops/service/run', reply(null)));
    await press('Check now');
    expect(await screen.findByText(/^Nothing was checked/)).toBeOnTheScreen();
  });
});

describe('approvals', () => {
  it('shows what would change and approves it once', async () => {
    const sent = serve();
    const asked = answerQuestions(true);
    await open();
    expect(
      await screen.findByText('Courier follow-up email: Empty → help@postex.pk'),
    ).toBeOnTheScreen();
    await press('Approve');

    expect(await screen.findByText('Approved by Sana Malik')).toBeOnTheScreen();
    expect(asked[0]!.text).toContain('Empty → help@postex.pk');
    expect(sent.map(({ path }) => path)).toEqual([
      '/api/approvals/22222222-2222-4222-8222-222222222222/approve',
    ]);
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeOnTheScreen();
  });

  it('says so when someone else decided it meanwhile', async () => {
    serve();
    answerQuestions(true);
    await open();
    await button('Turn down');
    const error = 'This request was already decided or replaced';
    server.use(post('/api/approvals/:id/:decision', reply({ error }, 409)));
    await press('Turn down');
    expect(await screen.findByText(error)).toBeOnTheScreen();
  });

  it('lets a store manager see their own request, and not decide it', async () => {
    serve('manager');
    const approvals = [
      {
        id: 'a1',
        status: 'pending',
        createdAt: '2026-01-15T08:00:00Z',
        decidedAt: null,
        by: 'Bilal',
        decidedBy: null,
        changes: [{ key: 'autoBook', label: 'Auto-booking', from: false, to: true }],
      },
    ];
    server.use(get('/api/approvals', reply({ approvals, canDecide: false })));
    await open();
    expect(await screen.findByText('Auto-booking: Off → On')).toBeOnTheScreen();
    expect(screen.getByText('Waiting for approval')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeOnTheScreen();
  });

  it('are not asked for by staff, whom the server refuses them', async () => {
    serve('staff');
    let asked = false;
    server.use(
      get('/api/approvals', () => {
        asked = true;
        return HttpResponse.json({ error: 'No' }, { status: 403 });
      }),
    );
    await open();
    expect(await screen.findByText('Nothing is switched on')).toBeOnTheScreen();
    expect(asked).toBe(false);
  });
});

describe('the settings', () => {
  it('tell a store manager what needs approval', async () => {
    serve('manager');
    await open('/automation/contacts');
    expect(await screen.findByText(/has to approve changes here/)).toBeOnTheScreen();
  });

  it('are not saved while something is wrong with them', async () => {
    const sent = serve();
    await open('/automation/booking');
    await type('How many days back to look', '90');
    await press('Save');
    expect(await screen.findByText('Enter 3 to 60 days')).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  it('keep rules about which courier, with a new one added', async () => {
    const sent = serve();
    await open('/automation/couriers');
    await press('Add a rule');
    await fireEvent.press((await screen.findAllByRole('button', { name: 'Cash over' })).at(-1)!);
    await type('Cash on delivery over', '15,000');
    await press('Save');
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]!.body).toEqual({
      courierRules: [
        { when: 'city', value: 'Quetta', courier: 'tcs' },
        { when: 'codOver', value: 15000, courier: 'postex' },
      ],
    });
  });

  it('say when the courier of a rule is no longer connected', async () => {
    serve('owner', [courier('postex', 'PostEx'), courier('leopards', 'Leopards')]);
    await open('/automation/couriers');
    expect(await screen.findByText(/^tcs is not connected/)).toBeOnTheScreen();
  });

  it('leave out the choice of courier for a store that has one', async () => {
    serve('owner', [courier('postex', 'PostEx')]);
    await open();
    expect(await screen.findByLabelText(/^Parcels and tracking/)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Which courier/)).not.toBeOnTheScreen();
  });

  it('pick one of the addresses at PostEx', async () => {
    const sent = serve();
    await open('/automation/parcels');
    await press('001 · Default Address · Lahore');
    await press('Save');
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]!.body).toEqual({ pickupAddressCode: '001' });
  });

  it('can be saved when PostEx does not tell its addresses', async () => {
    const sent = serve();
    server.use(get('/api/postex/addresses', reply({ error: 'PostEx did not answer' }, 400)));
    await open('/automation/parcels');
    expect(await screen.findByText('PostEx did not answer')).toBeOnTheScreen();
    await type('Usual weight in kg', '1');
    await press('Save');
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]!.body).toEqual({ defaultWeightKg: 1 });
  });

  describe('that someone else changed meanwhile', () => {
    /** Another person saves something, and this phone reads it. */
    async function changeElsewhere(changed: object) {
      const elsewhere = createFakeAutomation();
      elsewhere('PUT', '/api/settings', changed as Record<string, unknown>);
      let reads = 0;
      server.use(
        get('/api/ops/service', () => {
          reads += 1;
          return HttpResponse.json(elsewhere('GET', '/api/ops/service', {})!.body as JsonBodyType);
        }),
      );
      await act(() => focusManager.setFocused(false));
      await act(() => focusManager.setFocused(true));
      await waitFor(() => expect(reads).toBeGreaterThan(0));
      await act(() => jest.advanceTimersByTimeAsync(10));
    }

    it('are not replaced before the person knows', async () => {
      const sent = serve();
      await open('/automation/money');
      await type('Days after delivery until cash is late', '7');
      await changeElsewhere({ codLateDays: 14 });
      await press('Save');
      expect(await screen.findByText(/^Someone else changed this meanwhile/)).toBeOnTheScreen();
      expect(sent).toEqual([]);
      await press('Save');
      await waitFor(() => expect(sent).toHaveLength(1));
      expect(sent[0]!.body).toEqual({ codLateDays: 7 });
    });

    it('are left as they are when this person changed another one', async () => {
      const sent = serve();
      await open('/automation/money');
      await type('Days after delivery until cash is late', '7');
      await changeElsewhere({ codTaxPercent: '4' });
      await press('Save');
      await waitFor(() => expect(sent).toHaveLength(1));
      expect(sent[0]!.body).toEqual({ codLateDays: 7 });
    });
  });
});

it('lists what was done, and can show only what needs a look', async () => {
  serve();
  await open();
  await press('Activity');
  expect(await screen.findByText('#1021 booked with PostEx: PX-1021')).toBeOnTheScreen();
  await press(/^Needs a look/);
  await waitFor(() =>
    expect(screen.queryByText('#1021 booked with PostEx: PX-1021')).not.toBeOnTheScreen(),
  );
  expect(screen.getByText('#1039 not auto-booked: city not found')).toBeOnTheScreen();
});

it('shows nothing before Shopify is connected', async () => {
  serve();
  const connections = { ...me.connections, shopify: { connected: false } };
  server.use(get('/api/me', reply({ ...me, connections })));
  await open('/automation/activity');
  expect(await screen.findByText('Shopify is not connected')).toBeOnTheScreen();
});
