import { Share } from 'react-native';
import { focusManager } from '@tanstack/react-query';
import { HttpResponse } from 'msw';

import { type Question, questions } from '@/shared/ui';

import { act, fireEvent, openApp, screen, waitFor } from './support/app';
import { button, press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import {
  get,
  me,
  meAs,
  meWithoutShopify,
  put,
  quietBusiness,
  reply,
  server,
} from './support/server';

const postex = { courier: 'postex', name: 'PostEx' };
const problem = {
  ...postex,
  kind: 'late',
  tracking: 'PX-1',
  order: '#1021' as string | null,
  cod: 3200,
  paid: 0,
  missing: 3200,
  deliveredOn: '2026-01-02',
  days: 14,
};
const payout = {
  ...postex,
  date: '2026-01-12',
  parcels: 14,
  returns: 2,
  cod: 50000,
  fees: 2800,
  tax: 1000,
  expected: 46200,
  received: null as number | null,
  diff: null as number | null,
};
const money = {
  couriers: [
    { id: 'postex', name: 'PostEx', owed: 40000 },
    { id: 'leopards', name: 'Leopards', owed: 1500 },
  ],
  problems: [
    problem,
    { ...problem, kind: 'short', tracking: 'PX-2', order: null, paid: 3000, missing: 200 },
  ],
  payouts: [payout],
  lateDays: 10,
  totals: {
    owed: 41500,
    owedCount: 12,
    net: 38270,
    late: 1,
    lateAmt: 3200,
    short: 1,
    shortAmt: 200,
  },
  tax: { rate: 0.02, since: '2025-07-01', codPaid: 510000, withheld: 10200 },
  noPayoutData: ['TCS'],
};

/** The server's money check; saving what reached the bank changes it. */
function moneyCheck(first: object = money) {
  const held = { now: first, reads: 0 };
  const handler = get('/api/cod', () => {
    held.reads += 1;
    return HttpResponse.json(held.now);
  });
  return { held, handler };
}

async function open(path: string, ...handlers: Parameters<typeof server.use>) {
  savedItems.set('marginkite.session', 'tok-1');
  server.use(...handlers);
  await openApp(path);
}

const payoutPage = '/courier-money/postex/2026-01-12';
const field = () => screen.findByLabelText('What reached your bank');

describe('courier money', () => {
  it('opens from the Business tab and says how much is still to come', async () => {
    server.use(...quietBusiness);
    await open('/business', moneyCheck().handler);
    await press(/^Courier money/);

    expect(await screen.findByLabelText('From 12 delivered parcels: Rs 41,500')).toBeOnTheScreen();
    expect(screen.getByText('About Rs 38,270 after fees and tax.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Leopards: Rs 1,500')).toBeOnTheScreen();
    expect(screen.getByLabelText('Since Jul 1: Rs 10,200')).toBeOnTheScreen();
    expect(screen.getByText(/Not checked: TCS/)).toBeOnTheScreen();
  });

  it('lists what is late or short, and shares it as text for the couriers', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    const leopards = { ...problem, name: 'Leopards', tracking: 'LP-1', order: '#1030' };
    const problems = [...money.problems, { ...leopards, deliveredOn: null, days: null }];
    await open('/courier-money', moneyCheck({ ...money, problems }).handler);

    expect(
      await screen.findByLabelText(
        '#1021 · PostEx, PX-1 · Delivered 14 days ago, Rs 3,200, Not paid',
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText(/^PX-2 · PostEx, .*Rs 3,000 of Rs 3,200, Rs 200, Paid short$/),
    ).toBeOnTheScreen();
    await press('Share list');

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(share.mock.calls[0]?.[0]).toEqual({
      message:
        'PostEx\n' +
        'PX-1 (#1021): COD Rs 3,200, paid Rs 0, missing Rs 3,200, delivered Jan 2\n' +
        'PX-2: COD Rs 3,200, paid Rs 3,000, missing Rs 200, delivered Jan 2\n' +
        '\n' +
        'Leopards\n' +
        'LP-1 (#1030): COD Rs 3,200, paid Rs 0, missing Rs 3,200',
    });
  });

  it('shows the start of a long list, and all of it when asked', async () => {
    const problems = Array.from({ length: 12 }, (_, i) => ({
      ...problem,
      tracking: `PX-${i}`,
      order: `#${i}`,
    }));
    await open('/courier-money', moneyCheck({ ...money, problems }).handler);

    expect(await screen.findByLabelText(/^#9 ·/)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^#10 ·/)).not.toBeOnTheScreen();
    await press('Show all 12');
    expect(screen.getByLabelText(/^#11 ·/)).toBeOnTheScreen();
  });

  it('says so when nothing is late or short', async () => {
    await open('/courier-money', moneyCheck({ ...money, problems: [] }).handler);

    expect(await screen.findByText('Nothing late or short')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Share list' })).not.toBeOnTheScreen();
  });

  it('says so when there is nothing to check yet', async () => {
    const nothing = { ...money, couriers: [], problems: [], payouts: [] };
    await open('/courier-money', moneyCheck(nothing).handler);

    expect(await screen.findByText('Nothing to check yet')).toBeOnTheScreen();
    expect(screen.getByText(/Your couriers do not tell/)).toBeOnTheScreen();
    expect(screen.getByText(/Not checked: TCS/)).toBeOnTheScreen();
  });

  it('says what has to happen first when no courier was used yet', async () => {
    const nothing = { ...money, couriers: [], problems: [], payouts: [] };
    await open('/courier-money', moneyCheck({ ...nothing, noPayoutData: [] }).handler);

    expect(await screen.findByText(/Once a connected courier has delivered/)).toBeOnTheScreen();
  });

  it('does not show the invented money of a store without Shopify', async () => {
    const { held, handler } = moneyCheck();
    await open('/courier-money', handler, get('/api/me', reply(meWithoutShopify)));

    expect(await screen.findByText('Shopify is not connected')).toBeOnTheScreen();
    expect(held.reads).toBe(0);
  });

  it('says that asking the couriers can take a minute', async () => {
    let answer = () => {};
    const slow = get(
      '/api/cod',
      () => new Promise<Response>((resolve) => (answer = () => resolve(HttpResponse.json(money)))),
    );
    await open('/courier-money', slow);

    const waiting = 'Asking your couriers, this can take a minute';
    expect(await screen.findByRole('progressbar', { name: waiting })).toBeOnTheScreen();
    await act(() => answer());
    expect(await screen.findByLabelText(/From 12 delivered/)).toBeOnTheScreen();
    expect(screen.queryByRole('progressbar', { name: waiting })).not.toBeOnTheScreen();
  });

  it('names the page that could not be read', async () => {
    const broken = get('/api/cod', () =>
      HttpResponse.json({ error: 'No answer' }, { status: 400 }),
    );
    await open('/courier-money', broken);

    expect(await screen.findByText('Could not load courier money')).toBeOnTheScreen();
  });

  it('can try again when it could not be read', async () => {
    let works = false;
    const handler = get('/api/cod', () =>
      works ? HttpResponse.json(money) : HttpResponse.json({ error: 'No answer' }, { status: 400 }),
    );
    await open('/courier-money', handler);
    expect(await screen.findByText('No answer')).toBeOnTheScreen();

    works = true;
    await press('Try again');

    expect(await screen.findByLabelText(/From 12 delivered/)).toBeOnTheScreen();
  });
});

const LONG_AGO_MS = 10 * 60_000;

describe('one payout', () => {
  afterEach(() => act(() => focusManager.setFocused(undefined)));
  afterEach(() => jest.restoreAllMocks());

  /** Answers every question the screen asks with this, and keeps what was asked. */
  function answering(yes: boolean) {
    const asked: Question[] = [];
    jest.spyOn(questions, 'ask').mockImplementation(async (question) => {
      asked.push(question);
      return yes;
    });
    return asked;
  }

  it('says how the amount is made up, saves what arrived, and returns with the difference', async () => {
    const { held, handler } = moneyCheck();
    const sent: unknown[] = [];
    const save = put('/api/cod/payouts', async ({ request }) => {
      sent.push(await request.json());
      held.now = { ...money, payouts: [{ ...payout, received: 46000, diff: -200 }] };
      return HttpResponse.json({ ok: true });
    });
    await open('/courier-money', handler, save);
    await press(/^Jan 12, PostEx, Rs 46,200, Not checked/);

    expect(await screen.findByLabelText('14 parcels, 2 returned: Rs 50,000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Courier fees: −Rs 2,800')).toBeOnTheScreen();
    expect(screen.getByLabelText('Income tax, 2%: −Rs 1,000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Expected: Rs 46,200')).toBeOnTheScreen();
    await fireEvent.changeText(await field(), '46,000');
    await press('Save amount');

    expect(await button(/^Jan 12, PostEx, Rs 46,200, Rs 200 less/)).toBeOnTheScreen();
    expect(sent).toEqual([{ courier: 'postex', date: '2026-01-12', amount: 46000 }]);
  });

  it.each(['', 'abc', '-5', '1,50'])('does not send "%s"', async (typed) => {
    const sent = jest.fn();
    await open(
      payoutPage,
      moneyCheck().handler,
      put('/api/cod/payouts', () => {
        sent();
        return HttpResponse.json({ ok: true });
      }),
    );
    await fireEvent.changeText(await field(), typed);
    await press('Save amount');

    expect(await screen.findByText('Enter the amount, such as 12500')).toBeOnTheScreen();
    expect(sent).not.toHaveBeenCalled();
  });

  it('forgets an amount that is emptied after a yes, and takes one of nothing', async () => {
    const asked = answering(true);
    const sent: unknown[] = [];
    const save = put('/api/cod/payouts', async ({ request }) => {
      sent.push(((await request.json()) as { amount: number | null }).amount);
      return HttpResponse.json({ error: 'Try later' }, { status: 400 });
    });
    const known = { ...money, payouts: [{ ...payout, received: 46200, diff: 0 }] };
    await open(payoutPage, moneyCheck(known).handler, save);
    expect(await field()).toHaveDisplayValue('46200');

    await fireEvent.changeText(await field(), '');
    await press('Save amount');
    expect(await screen.findByText('Try later')).toBeOnTheScreen();
    await fireEvent.changeText(await field(), '0');
    await press('Save amount');

    await waitFor(() => expect(sent).toEqual([null, 0]));
    expect(asked.map(({ title }) => title)).toEqual([
      'Forget what reached your bank for this payout?',
    ]);
  });

  it('keeps the amount when the person does not want it forgotten', async () => {
    const asked = answering(false);
    const sent = jest.fn();
    const save = put('/api/cod/payouts', () => {
      sent();
      return HttpResponse.json({ ok: true });
    });
    const known = { ...money, payouts: [{ ...payout, received: 46200, diff: 0 }] };
    await open(payoutPage, moneyCheck(known).handler, save);
    await fireEvent.changeText(await field(), ' ');
    await press('Save amount');

    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatchObject({ yes: 'Forget it', destructive: true });
    expect(sent).not.toHaveBeenCalled();
    expect(screen.getByLabelText('What reached your bank')).toBeOnTheScreen();
  });

  /** Opens the payout, types an amount and saves it, with this as the server's answer. */
  async function saving(answer: () => Response | Promise<Response>, first: object = money) {
    const check = moneyCheck(first);
    const sent = jest.fn();
    const save = put('/api/cod/payouts', () => {
      sent();
      return answer() as never;
    });
    await open('/courier-money', check.handler, save);
    await press(/^Jan 12, PostEx, Rs 46,200/);
    await fireEvent.changeText(await field(), '46000');
    return { ...check, sent };
  }

  it('shows a saved amount even when the list cannot be read again', async () => {
    const { held } = await saving(() => {
      held.now = { broken: true };
      return HttpResponse.json({ ok: true });
    });
    await press('Save amount');

    expect(await button(/^Jan 12, PostEx, Rs 46,200, Rs 200 less/)).toBeOnTheScreen();
  });

  it.each([
    ['the server stops halfway', () => HttpResponse.json({ error: 'Broken' }, { status: 500 })],
    ['the connection drops', () => HttpResponse.error()],
  ])('says it may be saved when %s, and reads it again', async (_, answer) => {
    const { held } = await saving(() => {
      held.now = { ...money, payouts: [{ ...payout, received: 46000, diff: -200 }] };
      return answer();
    });
    await press('Save amount');

    expect(await screen.findByText(/It may still have been saved/)).toBeOnTheScreen();
    expect(
      await screen.findByLabelText('Reached your bank: Rs 46,000: Rs 200 less'),
    ).toBeOnTheScreen();
  });

  it('takes an unclear save that went through as saved, not as a change by someone else', async () => {
    const { held, sent } = await saving(() => {
      held.now = { ...money, payouts: [{ ...payout, received: 46000, diff: -200 }] };
      return HttpResponse.json({ error: 'Broken' }, { status: 500 });
    });
    await press('Save amount');
    await screen.findByLabelText('Reached your bank: Rs 46,000: Rs 200 less');

    await press('Save amount');

    expect(await button(/^Jan 12, PostEx, Rs 46,200, Rs 200 less/)).toBeOnTheScreen();
    expect(screen.queryByText(/Someone else changed this meanwhile/)).not.toBeOnTheScreen();
    expect(sent).toHaveBeenCalledTimes(1);
  });

  it('still sends again when an unclear save did not go through', async () => {
    let isBroken = true;
    const { sent } = await saving(() =>
      isBroken ? HttpResponse.error() : HttpResponse.json({ ok: true }),
    );
    await press('Save amount');
    await screen.findByText(/It may still have been saved/);
    isBroken = false;

    await press('Save amount');

    await waitFor(() => expect(sent).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(/Someone else changed this meanwhile/)).not.toBeOnTheScreen();
  });

  it('stops showing the last error once something else is typed', async () => {
    await saving(() => HttpResponse.error());
    await press('Save amount');
    await screen.findByText(/It may still have been saved/);

    await fireEvent.changeText(await field(), '45000');

    expect(screen.queryByText(/It may still have been saved/)).not.toBeOnTheScreen();
  });

  it('saves once when pressed twice', async () => {
    const { sent } = await saving(() => HttpResponse.json({ ok: true }));
    const save = await button('Save amount');
    await fireEvent.press(save);
    await fireEvent.press(save);

    await waitFor(() => expect(screen.queryByLabelText('What reached your bank')).toBeNull());
    expect(sent).toHaveBeenCalledTimes(1);
  });

  it('shows what a colleague entered meanwhile, and never replaces it unasked', async () => {
    const { held, sent } = await saving(() => HttpResponse.json({ ok: true }));
    held.now = { ...money, payouts: [{ ...payout, received: 45000, diff: -1200 }] };
    // Coming back to the app reads what is on screen again.
    await act(() => focusManager.setFocused(false));
    await act(() => jest.advanceTimersByTimeAsync(LONG_AGO_MS));
    await act(() => focusManager.setFocused(true));
    expect(await screen.findByLabelText(/^Reached your bank: Rs 45,000/)).toBeOnTheScreen();

    await press('Save amount');

    expect(await screen.findByText(/Someone else changed this meanwhile/)).toBeOnTheScreen();
    expect(sent).not.toHaveBeenCalled();
    await press('Save amount');
    await waitFor(() => expect(sent).toHaveBeenCalledTimes(1));
  });

  const aboutLeaving = (asked: Question[]) =>
    asked.filter(({ title }) => /^(Discard|Leave)/.test(title)).map(({ title }) => title);

  it('asks before a typed amount is lost', async () => {
    const asked = answering(false);
    await open(payoutPage, moneyCheck().handler);
    await fireEvent.changeText(await field(), '46000');

    await press('Back');

    await waitFor(() => expect(aboutLeaving(asked)).toEqual(['Discard the amount you typed?']));
    expect(await field()).toHaveDisplayValue('46000');
  });

  it('leaves without asking when nothing was typed', async () => {
    const asked = answering(true);
    await open(payoutPage, moneyCheck().handler);
    await field();

    await press('Back');

    await waitFor(() => expect(screen.queryByLabelText('What reached your bank')).toBeNull());
    expect(asked).toEqual([]);
  });

  it('goes back to the list after a save, without asking', async () => {
    const asked = answering(true);
    await saving(() => HttpResponse.json({ ok: true }));

    await press('Save amount');

    expect(await button(/^Jan 12, PostEx, Rs 46,200/)).toBeOnTheScreen();
    expect(asked).toEqual([]);
  });

  it('asks before leaving while it is being saved', async () => {
    const asked = answering(false);
    let finish = () => {};
    const waits = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const { sent } = await saving(() => waits.then(() => HttpResponse.json({ ok: true })));
    await press('Save amount');
    await waitFor(() => expect(sent).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save amount' })).toBeDisabled());

    await press('Back');

    await waitFor(() => expect(aboutLeaving(asked)).toEqual(['Leave while it is being saved?']));
    expect(screen.getByLabelText('What reached your bank')).toBeOnTheScreen();
    finish();
  });

  it('lets staff look, but not change', async () => {
    const staff = { ...me, store: { ...me.store, role: 'staff' } };
    await open(payoutPage, moneyCheck().handler, get('/api/me', reply(staff)));

    expect(await screen.findByText(/Only an owner, admin or store manager/)).toBeOnTheScreen();
    expect(screen.queryByLabelText('What reached your bank')).not.toBeOnTheScreen();
  });

  it('lets a store manager enter what reached the bank', async () => {
    await open(payoutPage, moneyCheck().handler, get('/api/me', reply(meAs('manager'))));
    expect(await screen.findByLabelText('What reached your bank')).toBeOnTheScreen();
  });

  it('says so when the payout does not exist', async () => {
    await open('/courier-money/postex/2020-01-01', moneyCheck().handler);
    expect(await screen.findByText('Payout not found')).toBeOnTheScreen();
  });
});
