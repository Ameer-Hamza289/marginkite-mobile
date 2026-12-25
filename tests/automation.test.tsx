import { focusManager } from '@tanstack/react-query';
import { HttpResponse, type JsonBodyType } from 'msw';
import { AccessibilityInfo } from 'react-native';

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
  const answer = createFakeAutomation(role);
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

const outcome = { booked: 0, fulfilled: 0, review: 0, failed: 0, trigger: 'timer' };

/** The service as the fake server has it, but for what is given. */
function serviceWith({ settings = {}, ...rest }: Record<string, unknown> & { settings?: object }) {
  const usual = createFakeAutomation()('GET', '/api/ops/service', {})!.body as {
    settings: object;
  };
  const body = { ...usual, ...rest, settings: { ...usual.settings, ...settings } };
  return get('/api/ops/service', reply(body as JsonBodyType));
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
    expect(asked[0]!.text).toMatch(
      /Orders of the last 21 days that are tagged confirmed, or have any other tag that says confirmed/,
    );
    expect(asked[0]!.text).not.toContain('customers are told');
    expect(sent).toEqual([{ path: '/api/settings', body: { autoBook: true } }]);
    expect(screen.getByLabelText('Next check: In about 5 min')).toBeOnTheScreen();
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

  it('reads the settings again first, and asks with what they are now', async () => {
    const sent = serve();
    const asked = answerQuestions(true);
    await switchOn();
    server.use(serviceWith({ settings: { autoBook: true, lookbackDays: 45 } }));
    await press('Check now');
    await waitFor(() => expect(sent.at(-1)!.path).toBe('/api/ops/service/run'));
    expect(asked.at(-1)!.text).toMatch(/^The settings were changed meanwhile/);
    expect(asked.at(-1)!.text).toMatch(/last 45 days/);
  });

  it('starts nothing when the settings cannot be read first', async () => {
    const sent = serve();
    answerQuestions(true);
    await switchOn();
    server.use(get('/api/ops/service', reply({ error: 'Server is busy' }, 503)));
    await press('Check now');
    expect(
      await screen.findByText(/^Nothing was started, as the settings could not be checked first/),
    ).toBeOnTheScreen();
    expect(sent.map(({ path }) => path)).not.toContain('/api/ops/service/run');
  });

  it('starts nothing when it was switched off meanwhile', async () => {
    const sent = serve();
    const asked = answerQuestions(true);
    await switchOn();
    server.use(serviceWith({ settings: { autoBook: false } }));
    await press('Check now');
    // The page, read again, says so in the place of the check.
    expect(await screen.findByText('Nothing is switched on')).toBeOnTheScreen();
    expect(asked).toHaveLength(1);
    expect(sent.map(({ path }) => path)).not.toContain('/api/ops/service/run');
  });

  it('says that it may still be going on when the answer does not come', async () => {
    serve();
    answerQuestions(true);
    await switchOn();
    server.use(post('/api/ops/service/run', reply({ error: 'Something broke' }, 500)));
    await press('Check now');
    expect(await screen.findByText(/The check may still be going on/)).toBeOnTheScreen();
  });

  it.each([
    ['nothing', null],
    ['the check before', { ...outcome, at: '2026-01-15T08:59:00Z', trigger: 'timer' }],
  ])('does not take %s for its result when another check is going on', async (_case, answer) => {
    serve();
    answerQuestions(true);
    await switchOn();
    server.use(post('/api/ops/service/run', reply(answer)));
    await press('Check now');
    expect(await screen.findByText(/^Another check was already going on/)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Your check/)).not.toBeOnTheScreen();
  });

  it('reads its result out', async () => {
    serve();
    answerQuestions(true);
    await switchOn();
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await press('Check now');
    await waitFor(() =>
      expect(announce).toHaveBeenCalledWith('Your check: 1 booked, 1 fulfilled, 1 to look at'),
    );
  });

  it('reads out that another check was going on, and drops that once its result came', async () => {
    serve();
    answerQuestions(true);
    await switchOn();
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    server.use(post('/api/ops/service/run', reply(null)));
    await press('Check now');
    expect(await screen.findByText(/^Another check was already going on/)).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith(expect.stringMatching(/^Another check was already/));

    const other = { ...outcome, booked: 2, at: '2026-01-15T09:00:09Z', trigger: 'shopify' };
    server.use(
      serviceWith({ settings: { autoBook: true }, lastRun: other.at, lastSummary: other }),
    );
    await act(() => focusManager.setFocused(false));
    await act(() => focusManager.setFocused(true));
    expect(await screen.findByLabelText('Result: 2 booked')).toBeOnTheScreen();
    expect(screen.queryByText(/^Another check was already going on/)).not.toBeOnTheScreen();
  });

  it('keeps its own result when a newer check took its place', async () => {
    serve();
    answerQuestions(true);
    await switchOn();
    const mine = { ...outcome, booked: 7, at: '2026-01-15T09:00:01Z', trigger: 'manual' };
    const newer = { ...outcome, at: '2026-01-15T09:00:09Z', trigger: 'shopify' };
    server.use(
      post('/api/ops/service/run', reply(mine)),
      serviceWith({ settings: { autoBook: true }, lastRun: newer.at, lastSummary: newer }),
    );
    await press('Check now');
    expect(await screen.findByLabelText('Your check: 7 booked')).toBeOnTheScreen();
    expect(screen.getByLabelText('Result: Nothing to do')).toBeOnTheScreen();
  });

  it('is sent once, however often it is pressed', async () => {
    serve();
    answerQuestions(true);
    await switchOn();
    let answer = () => {};
    const held = new Promise<void>((resolve) => (answer = resolve));
    let checks = 0;
    server.use(
      post('/api/ops/service/run', async () => {
        checks += 1;
        await held;
        return HttpResponse.json({ ...outcome, at: '2026-01-15T09:00:01Z', trigger: 'manual' });
      }),
    );
    await press('Check now');
    await waitFor(() => expect(checks).toBe(1));
    await fireEvent.press(screen.getByRole('button', { name: 'Check now' }));
    answer();
    expect(await button('Check now')).toBeEnabled();
    expect(checks).toBe(1);
  });

  it('says why the last one broke off', async () => {
    serve();
    const broken = { ...outcome, booked: 3, error: 'Shopify is down', at: 'x', trigger: 'timer' };
    server.use(serviceWith({ settings: { autoBook: true }, lastSummary: broken }));
    await open();
    expect(await screen.findByLabelText('Result: 3 booked, then it stopped')).toBeOnTheScreen();
    expect(screen.getByText('The last check stopped: Shopify is down')).toBeOnTheScreen();
  });

  it('is followed until it ends, and cannot be started twice', async () => {
    serve();
    const settings = { autoBook: true };
    server.use(serviceWith({ settings, running: true, lastSummary: { ...outcome, at: 'x' } }));
    await open();
    expect(await screen.findByLabelText('Next check: Running now')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Check now' })).toBeDisabled();
    expect(screen.queryByLabelText(/^Result/)).not.toBeOnTheScreen();

    server.use(serviceWith({ settings }));
    await act(() => jest.advanceTimersByTimeAsync(5000));
    expect(await screen.findByLabelText('Next check: In about 5 min')).toBeOnTheScreen();
  });

  it('is said to be finishing when everything is switched off meanwhile', async () => {
    serve();
    server.use(serviceWith({ running: true }));
    await open();
    expect(await screen.findByText(/still finishing/)).toBeOnTheScreen();
  });

  it('is not offered without a courier', async () => {
    serve('owner', []);
    server.use(serviceWith({ settings: { autoBook: true } }));
    await open();
    expect(await screen.findByText('No courier is connected')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Check now' })).not.toBeOnTheScreen();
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

  it('says that approving has real parcels booked', async () => {
    serve();
    const asked = answerQuestions(false);
    const change = { key: 'autoBook', label: 'Auto-booking', from: false, to: true };
    const { approvals } = createFakeAutomation()('GET', '/api/approvals', {})!.body as {
      approvals: object[];
    };
    const wanted = [{ ...approvals[0], changes: [change] }];
    server.use(get('/api/approvals', reply({ approvals: wanted, canDecide: true })));
    await open();
    await press('Approve');
    expect(asked[0]!.text).toContain('Auto-booking: Off → On');
    expect(asked[0]!.text).toMatch(/are booked with PostEx/);
    expect(asked[0]!.text).toMatch(/Up to 25 orders/);
  });

  it('reads the settings again first, and asks with what they are now', async () => {
    serve();
    const asked = answerQuestions(false);
    const change = { key: 'autoBook', label: 'Auto-booking', from: false, to: true };
    const { approvals } = createFakeAutomation()('GET', '/api/approvals', {})!.body as {
      approvals: object[];
    };
    const wanted = [{ ...approvals[0], changes: [change] }];
    server.use(
      get('/api/approvals', reply({ approvals: wanted, canDecide: true })),
      serviceWith({ settings: { riskHold: true } }),
    );
    await open();
    await button('Approve');
    server.use(serviceWith({ settings: { riskHold: false } }));
    await press('Approve');
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]!.text).toMatch(/^The settings were changed meanwhile/);
    expect(asked[0]!.text).toMatch(/likely to come back are booked too/);
  });

  it('is not sent when it was decided meanwhile', async () => {
    const sent = serve();
    const asked = answerQuestions(true);
    await open();
    await button('Approve');
    const { approvals } = createFakeAutomation()('GET', '/api/approvals', {})!.body as {
      approvals: object[];
    };
    const decided = [{ ...approvals[0], status: 'approved', decidedBy: 'Sana Malik' }];
    server.use(get('/api/approvals', reply({ approvals: decided, canDecide: true })));
    await press('Approve');
    expect(await screen.findByText(/^This was decided meanwhile/)).toBeOnTheScreen();
    expect(asked).toEqual([]);
    expect(sent).toEqual([]);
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

describe('approvals that cannot be read', () => {
  const busy = () => get('/api/approvals', reply({ error: 'Server is busy' }, 503));
  const failed = 'Could not load the changes waiting for approval';
  const unchecked =
    'Nothing was saved, as the app could not check the changes still waiting for approval.';
  const waitingOf = (changes: object[]) => {
    const { approvals } = createFakeAutomation()('GET', '/api/approvals', {})!.body as {
      approvals: object[];
    };
    const mine = [{ ...approvals[0], changes }];
    return get('/api/approvals', reply({ approvals: mine, canDecide: false }));
  };

  it('leave the page and its settings to see, and say so in their own place', async () => {
    serve();
    server.use(busy());
    await open();
    expect(await screen.findByText(failed)).toBeOnTheScreen();
    expect(screen.getByText('Nothing is switched on')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Parcels and tracking/)).toBeOnTheScreen();

    server.use(
      get(
        '/api/approvals',
        reply(createFakeAutomation()('GET', '/api/approvals', {})!.body as JsonBodyType),
      ),
    );
    await press('Try again: changes waiting for approval');
    expect(
      await screen.findByText('Courier follow-up email: Empty → help@postex.pk'),
    ).toBeOnTheScreen();
    expect(screen.queryByText(failed)).not.toBeOnTheScreen();
  });

  it('stop a store manager from saving, which could drop what waits, and offer to read them again', async () => {
    const sent = serve('manager');
    server.use(busy());
    await open('/automation/contacts');
    expect(await screen.findByText(failed)).toBeOnTheScreen();
    await type('Phone', '0300 1');
    await press('Save');
    expect(await screen.findByText(unchecked)).toBeOnTheScreen();
    expect(sent).toEqual([]);

    const waiting = [
      { key: 'senderName', label: 'Sender name', from: '', to: 'Pearl Desk' },
      { key: 'senderPhone', label: 'Sender phone', from: '', to: '0300' },
    ];
    server.use(waitingOf(waiting));
    await press('Try again');
    expect(await screen.findByText(/Sender name: Empty → Pearl Desk/)).toBeOnTheScreen();
    expect(screen.queryByText(unchecked)).not.toBeOnTheScreen();
    await press('Save');
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]!.body).toEqual({ senderName: 'Pearl Desk', senderPhone: '0300 1' });
  });

  it('stop a store manager again when reading them again fails too', async () => {
    const sent = serve('manager');
    server.use(busy());
    await open('/automation/money');
    await type('Days after delivery until cash is late', '7');
    await press('Save');
    expect(await screen.findByText(unchecked)).toBeOnTheScreen();
    await press('Try again');
    await press('Save');
    expect(await screen.findByText(unchecked)).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  it('do not stop the owner, whose changes need no approval', async () => {
    const sent = serve();
    server.use(busy());
    await open('/automation/money');
    await type('Days after delivery until cash is late', '7');
    await press('Save');
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]!.body).toEqual({ codLateDays: 7 });
    expect(screen.queryByText(unchecked)).not.toBeOnTheScreen();
  });

  it('let nothing be approved before they can be read', async () => {
    const sent = serve();
    answerQuestions(true);
    await open();
    await button('Approve');
    server.use(busy());
    await press('Approve');
    expect(
      await screen.findByText(/^Nothing was decided, as the settings could not be checked first/),
    ).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });
});

describe('for staff', () => {
  const onlyThem = 'Only the owner, an admin or a store manager can change this.';

  it('offers no check, which books real parcels', async () => {
    serve('staff');
    server.use(serviceWith({ settings: { autoBook: true } }));
    await open();
    expect(await screen.findByText('Confirmed orders are booked')).toBeOnTheScreen();
    expect(screen.getByText(onlyThem)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Check now' })).not.toBeOnTheScreen();
  });

  it.each(['staff', 'viewer'])('offers no Save to %s', async (role) => {
    serve(role);
    await open('/automation/booking');
    expect(await screen.findByText(onlyThem)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeOnTheScreen();
  });
});

describe('the settings', () => {
  it('tell a store manager what needs approval', async () => {
    serve('manager');
    await open('/automation/contacts');
    expect(await screen.findByText(/has to approve changes here/)).toBeOnTheScreen();
  });

  it('have a store manager ask rather than switch on', async () => {
    const sent = serve('manager');
    const asked = answerQuestions(true);
    await open('/automation/booking');
    await flip('Book confirmed orders', true);
    await press('Save');
    expect(
      await screen.findByText('Sent for approval. Until then nothing changes.'),
    ).toBeOnTheScreen();
    expect(await screen.findByText(/autoBook: Off → On/)).toBeOnTheScreen();
    expect(asked[0]!.title).toBe('Ask for this?');
    expect(sent).toHaveLength(1);
    // It stays as it is until someone approves it.
    expect(screen.getByLabelText('Book confirmed orders')).not.toBeChecked();
  });

  it('tell a store manager that switching off waits too, and that booking goes on until then', async () => {
    const sent = serve('manager');
    server.use(serviceWith({ settings: { autoBook: true } }));
    await open('/automation/booking');
    await flip('Book confirmed orders', false);
    await press('Save');
    expect(
      await screen.findByText('Sent for approval. Until then nothing changes.'),
    ).toBeOnTheScreen();
    expect(sent).toEqual([{ path: '/api/settings', body: { autoBook: false } }]);
    expect(screen.getByTestId('screen-title-automatic booking')).toBeOnTheScreen();
  });

  it('tell a store manager which part was saved and which waits', async () => {
    serve('manager');
    answerQuestions(true);
    await open('/automation/booking');
    await flip('Book confirmed orders', true);
    await type('Tag of a confirmed order', 'cod-ok');
    await press('Save');
    expect(
      await screen.findByText(
        'Part of it is saved. The rest was sent for approval, and does not change until then.',
      ),
    ).toBeOnTheScreen();
  });

  it('keep what a store manager still waits for when they ask for more', async () => {
    const sent = serve('manager');
    const waiting = [
      { key: 'senderName', label: 'Sender name', from: '', to: 'Pearl Desk' },
      { key: 'senderPhone', label: 'Sender phone', from: '', to: '0300' },
    ];
    const { approvals } = createFakeAutomation()('GET', '/api/approvals', {})!.body as {
      approvals: object[];
    };
    const mine = [{ ...approvals[0], changes: waiting }];
    server.use(get('/api/approvals', reply({ approvals: mine, canDecide: false })));
    await open('/automation/contacts');
    expect(await screen.findByText(/Sender name: Empty → Pearl Desk/)).toBeOnTheScreen();
    await type('Phone', '0300 1');
    await press('Save');
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]!.body).toEqual({ senderName: 'Pearl Desk', senderPhone: '0300 1' });
  });

  it('keep Save under the thumb below a long page', async () => {
    serve();
    await open('/automation/booking');
    expect(await screen.findByTestId('bottom-bar')).toContainElement(await button('Save'));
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
    await type('Cash on delivery over, in PKR, rule 2', '15,000');
    await press('Save');
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]!.body).toEqual({
      courierRules: [
        { when: 'city', value: 'Quetta', courier: 'tcs' },
        { when: 'codOver', value: 15000, courier: 'postex' },
      ],
    });
  });

  it('keep what was typed in a rule when its own kind is pressed again', async () => {
    serve();
    await open('/automation/couriers');
    await type('City, rule 1', 'Sukkur');
    await fireEvent.press((await screen.findAllByRole('button', { name: 'City' }))[0]!);
    expect(screen.getByLabelText('City, rule 1')).toHaveDisplayValue('Sukkur');
  });

  it('say when the courier of a rule is no longer connected', async () => {
    serve('owner', [
      courier('postex', 'PostEx'),
      courier('leopards', 'Leopards'),
      { ...courier('tcs', 'TCS'), connected: false },
    ]);
    await open('/automation/couriers');
    expect(await screen.findByText(/^TCS is not connected/)).toBeOnTheScreen();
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

describe('when no clear answer comes', () => {
  const never = () => new Promise<never>(() => {});
  const refused = () => HttpResponse.json({ error: 'Something broke' }, { status: 500 });

  /** The change is answered by `answer`, and from then on the page cannot be read again. */
  function failingChange(
    method: typeof post,
    path: string,
    answer: () => Promise<Response> | Response,
  ) {
    let arrived = 0;
    server.use(
      method(path, () => {
        arrived += 1;
        server.use(get('/api/ops/service', reply({ error: 'Down' }, 503)));
        return answer();
      }),
    );
    return () => arrived;
  }

  /** The page can be read again, and is, as when the person comes back to the app. */
  async function readsWorkAgain(settings: object = {}) {
    server.use(serviceWith({ settings }));
    await act(() => focusManager.setFocused(false));
    await act(() => focusManager.setFocused(true));
  }

  /** Lets a change that never gets an answer run out of time. */
  async function runOut(arrived: () => number, ms: number) {
    await waitFor(() => expect(arrived()).toBe(1));
    await act(() => jest.advanceTimersByTimeAsync(ms));
  }

  describe.each([
    ['a 500', refused, 0],
    ['no answer', never, 20_000],
  ])('approving, after %s', (_case, answer, wait) => {
    it('may have been approved, and cannot be tried again before the page is read', async () => {
      serve();
      answerQuestions(true);
      await open();
      await button('Approve');
      const arrived = failingChange(post, '/api/approvals/:id/:decision', answer);
      await press('Approve');
      await runOut(arrived, wait);
      expect(
        await screen.findByText(
          /It may still have been saved. Look above whether it is still waiting/,
        ),
      ).toBeOnTheScreen();
      expect(await button('Approve')).toBeDisabled();
      await readsWorkAgain();
      await waitFor(() => expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled());
      expect(arrived()).toBe(1);
    });
  });

  describe.each([
    ['a 500', refused, 0],
    ['no answer', never, 20_000],
  ])('saving, after %s', (_case, answer, wait) => {
    it('may have been saved, and cannot be saved again before the page is read', async () => {
      serve();
      await open('/automation/money');
      await type('Days after delivery until cash is late', '7');
      const arrived = failingChange(put, '/api/settings', answer);
      await press('Save');
      await runOut(arrived, wait);
      expect(
        await screen.findByText(/It may still have been saved. Once this page is up to date/),
      ).toBeOnTheScreen();
      expect(await button('Save')).toBeDisabled();
      await readsWorkAgain();
      await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled());
      expect(arrived()).toBe(1);
    });
  });

  it('may still be checking after no answer, and cannot be checked again before the page is read', async () => {
    serve();
    answerQuestions(true);
    await switchOn();
    const arrived = failingChange(post, '/api/ops/service/run', never);
    await press('Check now');
    await runOut(arrived, 180_000);
    expect(
      await screen.findByText(/took too long[^]*The check may still be going on/),
    ).toBeOnTheScreen();
    expect(await button('Check now')).toBeDisabled();
    await readsWorkAgain({ autoBook: true });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Check now' })).toBeEnabled());
    expect(arrived()).toBe(1);
  });

  it('sends an approval once, however often it is pressed', async () => {
    serve();
    answerQuestions(true);
    await open();
    await button('Approve');
    let answerIt = () => {};
    const held = new Promise<void>((resolve) => (answerIt = resolve));
    let sent = 0;
    server.use(
      post('/api/approvals/:id/:decision', async () => {
        sent += 1;
        await held;
        return HttpResponse.json({ id: 'x' });
      }),
    );
    await press('Approve');
    await waitFor(() => expect(sent).toBe(1));
    await fireEvent.press(screen.getByRole('button', { name: 'Approve' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Turn down' }));
    answerIt();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Approve' })).toBeOnTheScreen(),
    );
    expect(sent).toBe(1);
  });

  it('saves once, however often Save is pressed', async () => {
    serve();
    await open('/automation/money');
    await type('Days after delivery until cash is late', '7');
    let answerIt = () => {};
    const held = new Promise<void>((resolve) => (answerIt = resolve));
    let sent = 0;
    server.use(
      put('/api/settings', async () => {
        sent += 1;
        await held;
        return HttpResponse.json({ autoBook: false });
      }),
    );
    const save = await button('Save');
    await fireEvent.press(save);
    await fireEvent.press(save);
    await waitFor(() => expect(sent).toBe(1));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    answerIt();
    await screen.findByTestId('screen-title-automation');
    expect(sent).toBe(1);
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

it('marks what needs a look with a word, not by colour alone', async () => {
  serve();
  const events = [
    { at: '2026-01-15T08:30:00Z', type: 'error', message: 'PostEx refused #1040' },
    { at: '2026-01-15T08:20:00Z', type: 'review', message: '#1039 not auto-booked' },
    { at: '2026-01-15T08:10:00Z', type: 'booked', message: '#1021 booked with PostEx' },
  ];
  server.use(get('/api/ops/activity', reply(events)));
  await open('/automation/activity');
  expect(await screen.findByText('PostEx refused #1040')).toBeOnTheScreen();
  expect(screen.getAllByText('Problem')).toHaveLength(1);
  // The filter, and the one event.
  expect(screen.getAllByText('Needs a look')).toHaveLength(2);
});

it('leads back from a settings page that does not exist', async () => {
  serve();
  await open('/automation/nowhere');
  expect(await screen.findByText('Page not found')).toBeOnTheScreen();
  await press('Back to automation');
  expect(await screen.findByTestId('screen-title-automation')).toBeOnTheScreen();
});

it('shows nothing before Shopify is connected', async () => {
  serve();
  const connections = { ...me.connections, shopify: { connected: false } };
  server.use(get('/api/me', reply({ ...me, connections })));
  await open('/automation/activity');
  expect(await screen.findByText('Shopify is not connected')).toBeOnTheScreen();
});
