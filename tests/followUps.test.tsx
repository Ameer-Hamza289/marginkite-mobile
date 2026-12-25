import { AccessibilityInfo, Linking, Share } from 'react-native';
import { focusManager } from '@tanstack/react-query';
import { HttpResponse } from 'msw';

import { act, fireEvent, openApp, screen, waitFor, within } from './support/app';
import { answerQuestions, button, press } from './support/orderActions';
import { lightColors } from '@/shared/theme/colors';

import { savedItems } from './support/secureStore';
import { get, order, post, reply, server } from './support/server';

const stuck = (number: number, more: object = {}, news: object = {}) => ({
  ...order,
  gid: `gid://shopify/Order/${number}`,
  name: `#${number}`,
  stage: 'in_transit',
  tracking: `PX-${number}`,
  courier: 'postex',
  courierName: 'PostEx',
  px: { status: 'Booked', city: 'Multan', amount: 900 },
  followup: {
    kind: 'pickup',
    title: 'Not picked up',
    since: '2026-01-15T06:00:00Z',
    idleHours: 53,
    latest: 'Booked',
    sent: [] as object[],
    due: true,
    ...news,
  },
  ...more,
});
type Row = ReturnType<typeof stuck>;
const byTcs = { courier: 'tcs', courierName: 'TCS' };
const asked = (row: Row): Row => ({
  ...row,
  followup: { ...row.followup, due: false, sent: [{ at: '2026-01-17T06:00:00Z' }] },
});
const mark = 'Mark as followed up';
const page = '/follow-ups';

let rows: Row[] = [];
let reads = 0;
let sent: { channel: string; items: { tracking: string }[] }[] = [];
const openURL = jest.spyOn(Linking, 'openURL');
const share = jest.spyOn(Share, 'share');

beforeEach(() => {
  reads = 0;
  sent = [];
  openURL.mockReset().mockResolvedValue(undefined);
  share.mockReset().mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
});

async function openWith(
  path: string,
  orders: Row[],
  settings: object = {},
  ...handlers: Parameters<typeof server.use>
) {
  savedItems.set('marginkite.session', 'tok-1');
  rows = orders;
  const list = get('/api/ops/orders', () => {
    reads += 1;
    return HttpResponse.json({ rows, counts: {} });
  });
  const contactDefaults = { name: 'Pearl House', email: '', phone: '' };
  const service = get('/api/ops/service', reply({ settings, contactDefaults }));
  const followUps = post('/api/ops/followups', async ({ request }) => {
    const body = (await request.json()) as (typeof sent)[number];
    sent.push(body);
    const told = body.items.map(({ tracking }) => tracking);
    rows = rows.map((row) => (told.includes(row.tracking) ? asked(row) : row));
    return HttpResponse.json({ ok: true, count: told.length });
  });
  server.use(...handlers, list, service, followUps);
  await openApp(path);
}

const tick = (number: number) =>
  screen.findByRole('checkbox', { name: new RegExp(`#${number}\\b`) });
/** A long list only draws what is near the screen. */
async function scrollToEnd() {
  const list = screen.getByTestId('stuck-parcels');
  const layoutMeasurement = { height: 500, width: 400 };
  const contentSize = { height: 2500, width: 400 };
  await fireEvent(list, 'layout', { nativeEvent: { layout: layoutMeasurement } });
  await fireEvent(list, 'contentSizeChange', 400, 2500);
  await fireEvent.scroll(list, {
    nativeEvent: { contentOffset: { x: 0, y: 2000 }, contentSize, layoutMeasurement },
  });
  await act(() => jest.advanceTimersByTimeAsync(1000));
}
const message = () => screen.findByLabelText('Message');

describe('the way to asking about all stuck parcels', () => {
  const tab = '/orders?stage=followup';

  it('is not offered beside a search, as it is about all of them', async () => {
    await openWith(tab, [stuck(1), stuck(2)]);
    await button('Follow up on 2 parcels');

    await fireEvent.changeText(screen.getByLabelText('Search orders'), '#1');

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /Follow up on/ })).not.toBeOnTheScreen(),
    );
  });

  it('opens from the orders to follow up', async () => {
    await openWith(tab, [stuck(1), stuck(2), asked(stuck(3))]);

    await press('Follow up on 2 parcels');

    expect(await tick(1)).toBeOnTheScreen();
    expect(screen.queryByRole('checkbox', { name: /#3/ })).not.toBeOnTheScreen();
  });

  it.each([
    ['a single parcel is stuck', [stuck(1), asked(stuck(2))], tab, 2],
    ['looking at other orders', [stuck(1), stuck(2)], '/orders?stage=in_transit', 2],
  ])('is not there when %s', async (_, orders, path, shown) => {
    await openWith(path, orders);

    expect(await screen.findAllByRole('button', { name: /#\d/ })).toHaveLength(shown);
    expect(screen.queryByRole('button', { name: /Follow up on/ })).not.toBeOnTheScreen();
  });
});

describe('asking about several parcels', () => {
  it('writes one message about the ticked ones, and marks those once sent', async () => {
    await openWith(page, [stuck(1), stuck(2), stuck(3)], { postexWhatsapp: '0300 7654321' });
    await fireEvent.press(await tick(2));

    await press('Write to PostEx about 2 parcels');
    const text = (await message()).props.value as string;
    expect(text).toMatch(/1\. PX-1 \(order #1, Multan\)[^]*2\. PX-3 \(order #3, Multan\)/);
    expect(text).not.toMatch(/PX-2/);
    await press('WhatsApp PostEx');
    expect(await screen.findByText(/Then mark 2 parcels/)).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await press(mark);

    await waitFor(() => expect(screen.queryByRole('checkbox', { name: /#1/ })).toBeNull());
    expect(await tick(2)).not.toBeChecked();
    expect(decodeURIComponent(openURL.mock.calls[0]?.[0] ?? '')).toMatch(/PX-1 [^]*PX-3 /);
    const item = { kind: 'pickup', title: 'Not picked up' };
    expect(sent).toEqual([
      {
        channel: 'whatsapp',
        items: [
          { ...item, tracking: 'PX-1', order: '#1' },
          { ...item, tracking: 'PX-3', order: '#3' },
        ],
      },
    ]);
  });

  it('keeps the ways to send, and then the mark, under the thumb, and says it was asked', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await openWith(page, [stuck(1), stuck(2)], { postexWhatsapp: '0300 7654321' });
    await press('Write to PostEx about 2 parcels');
    const bar = async () => within(await screen.findByTestId('bottom-bar'));
    expect((await bar()).getByRole('button', { name: 'WhatsApp PostEx' })).toBeOnTheScreen();
    expect((await bar()).queryByLabelText('Message')).not.toBeOnTheScreen();

    await press('WhatsApp PostEx');

    expect(await (await bar()).findByRole('button', { name: mark })).toBeOnTheScreen();
    expect((await bar()).getByRole('header', { name: 'Did you send it?' })).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith('Did you send it?');
  });

  it('never tells one courier about the parcels of another', async () => {
    const settings = { postexWhatsapp: '0300 7654321' };
    await openWith(page, [stuck(1), stuck(2, byTcs), stuck(3, byTcs)], settings);
    expect(await tick(1)).toBeOnTheScreen();
    expect(screen.queryByRole('checkbox', { name: /#2/ })).not.toBeOnTheScreen();

    await press('TCS');
    await press('Write to TCS about 2 parcels');

    expect((await message()).props.value).not.toMatch(/PX-1\b/);
    expect(await button('Share message')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /WhatsApp/ })).not.toBeOnTheScreen();
  });

  it('needs a parcel to write about', async () => {
    await openWith(page, [stuck(1)]);
    await fireEvent.press(await tick(1));

    expect(await button('Tick a parcel first')).toBeDisabled();
  });

  it('keeps a message short enough to be opened by another app', async () => {
    const many = Array.from({ length: 21 }, (_, index) => stuck(index + 100));
    await openWith(page, many);
    expect(await button('Write to PostEx about 20 parcels')).toBeOnTheScreen();
    const note =
      '20 are ticked, as one message holds 20 at most. Ask about the other 1 in a second message.';
    expect(screen.getByText(note)).toBeOnTheScreen();

    await fireEvent.press(await tick(100));
    expect(await screen.findByText(/19 are ticked.*the other 2 in a second/)).toBeOnTheScreen();
    await fireEvent.press(await tick(100));
    expect(screen.queryByText(/20 parcels at most/)).not.toBeOnTheScreen();
    await scrollToEnd();
    await fireEvent.press(await tick(120));

    expect(await screen.findByText('Choose 20 parcels at most.')).toBeOnTheScreen();
    expect(await button('Write to PostEx about 21 parcels')).toBeDisabled();
  });

  it('says when nobody has to be asked', async () => {
    await openWith(page, [asked(stuck(1))]);

    expect(await screen.findByText('Nothing to ask about now')).toBeOnTheScreen();
  });
});

describe('news about the parcels', () => {
  const lookAgain = async () => {
    const before = reads;
    await act(() => focusManager.setFocused(false));
    await act(() => focusManager.setFocused(true));
    await waitFor(() => expect(reads).toBeGreaterThan(before));
  };
  const writeThenHear = async (news: Row[]) => {
    await openWith(page, [stuck(1), stuck(2)]);
    await press('Write to PostEx about 2 parcels');
    await fireEvent.changeText(await message(), 'My words');
    rows = news;
    await lookAgain();
  };
  afterEach(() => act(() => focusManager.setFocused(undefined)));

  it.each([
    ['a colleague asked meanwhile', asked(stuck(2))],
    ['the parcel moved', stuck(2, { followup: null })],
    ['it is stuck on something else', stuck(2, {}, { kind: 'hub' })],
  ])('stops a message that is no longer right: %s', async (_, news) => {
    await writeThenHear([stuck(1), news as Row]);

    expect(await screen.findByText('About #2.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Share message' })).toBeDisabled();

    await press('Start again with the latest');
    expect(await tick(1)).toBeOnTheScreen();
  });

  it('makes starting again the one thing to do', async () => {
    await writeThenHear([stuck(1), asked(stuck(2))]);

    expect(await button('Start again with the latest')).toHaveStyle({
      backgroundColor: lightColors.brand,
    });
    expect(screen.getByRole('button', { name: 'Share message' })).not.toHaveStyle({
      backgroundColor: lightColors.brand,
    });
  });

  describe('once the message went out', () => {
    const sendThenHear = async (news: Row[], ...handlers: Parameters<typeof server.use>) => {
      await openWith(page, [stuck(1), stuck(2), stuck(3)], {}, ...handlers);
      await press('Write to PostEx about 3 parcels');
      await press('Share message');
      await button(mark);
      rows = news;
      await lookAgain();
    };

    it('still marks the parcels that have no other news', async () => {
      await sendThenHear([stuck(1), stuck(2, {}, { kind: 'hub' }), stuck(3)]);

      expect(
        await screen.findByText('There is other news about #2, so it is left out.'),
      ).toBeOnTheScreen();
      expect(screen.getByText(/Then mark 2 parcels/)).toBeOnTheScreen();
      expect(screen.queryByText('There is other news now')).not.toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Share message' })).toBeDisabled();
      await press(mark);

      await waitFor(() => expect(sent).toHaveLength(1));
      expect(sent[0]?.items.map(({ tracking }) => tracking)).toEqual(['PX-1', 'PX-3']);
      expect(share).toHaveBeenCalledTimes(1);
    });

    it('says the others are marked when only the answer got lost', async () => {
      const lost = post('/api/ops/followups', async ({ request }) => {
        const told = ((await request.json()) as (typeof sent)[number]).items.map((i) => i.tracking);
        rows = rows.map((row) => (told.includes(row.tracking) ? asked(row) : row));
        return HttpResponse.error();
      });
      await sendThenHear([stuck(1), stuck(2, {}, { kind: 'hub' }), stuck(3)], lost);
      await screen.findByText(/so it is left out/);
      await press(mark);

      expect(await screen.findByText('Marked 2 parcels as followed up.')).toBeOnTheScreen();
      expect(screen.queryByText(/may not have worked/)).not.toBeOnTheScreen();
    });

    it('marks nothing when every parcel has other news', async () => {
      await sendThenHear([asked(stuck(1)), stuck(2, { followup: null }), asked(stuck(3))]);

      expect(await screen.findByText('About #1, #2, #3.')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: mark })).not.toBeOnTheScreen();
      await press('Start again with the latest');
      expect(await screen.findByText('Nothing to ask about now')).toBeOnTheScreen();
      expect(sent).toEqual([]);
    });
  });

  it('is not taken from a courier that did not answer', async () => {
    const { followup, ...unknown } = stuck(2);
    await writeThenHear([stuck(1), unknown as Row]);

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Share message' })).toBeEnabled(),
    );
    expect(screen.queryByText('There is other news now')).not.toBeOnTheScreen();
  });

  it('says why sending is off when it cannot be read, and keeps the text', async () => {
    let isDown = false;
    const down = get('/api/ops/orders', () => {
      if (!isDown) return undefined;
      reads += 1;
      return HttpResponse.json({ error: 'The server is down.' }, { status: 503 });
    });
    await openWith(page, [stuck(1), stuck(2)], {}, down);
    await press('Write to PostEx about 2 parcels');
    await fireEvent.changeText(await message(), 'My words');
    isDown = true;
    await lookAgain();

    expect(await screen.findByText(/The server is down/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Share message' })).toBeDisabled();
    isDown = false;
    await lookAgain();

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Share message' })).toBeEnabled(),
    );
    expect(await message()).toHaveDisplayValue('My words');
  });

  it('does not change the courier or the ticks', async () => {
    await openWith(page, [stuck(1), stuck(2)]);
    await fireEvent.press(await tick(1));
    rows = [stuck(3, byTcs), stuck(1), stuck(2)];
    await lookAgain();

    expect(await button('TCS')).toBeOnTheScreen();
    expect(await button('Write to PostEx about 1 parcel')).toBeOnTheScreen();
    expect(await tick(1)).not.toBeChecked();
  });

  it('keeps what was typed while the parcels stay the same', async () => {
    await writeThenHear([stuck(1), stuck(2), stuck(3)]);

    expect(await message()).toHaveDisplayValue('My words');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Share message' })).toBeEnabled(),
    );
  });
});

describe('when something goes wrong', () => {
  it.each([
    ['the server fails', () => HttpResponse.json({ error: 'Down' }, { status: 500 })],
    ['the phone is offline', () => HttpResponse.error()],
    ['the reply makes no sense', () => HttpResponse.json({ hello: 1 })],
  ])('offers to mark them again when %s', async (_, failure) => {
    let isDown = true;
    const down = post('/api/ops/followups', () => (isDown ? failure() : undefined));
    await openWith(page, [stuck(1), stuck(2)], {}, down);
    await press('Write to PostEx about 2 parcels');
    await press('Share message');
    await press(mark);
    expect(
      await screen.findByText(/Marking 2 parcels as followed up may not have/),
    ).toBeOnTheScreen();

    isDown = false;
    await press(mark);

    expect(await screen.findByText('Nothing to ask about now')).toBeOnTheScreen();
    expect(sent).toHaveLength(1);
    expect(share).toHaveBeenCalledTimes(1);
  });

  it('says they are marked when only the answer got lost', async () => {
    const lost = post('/api/ops/followups', () => {
      rows = rows.map(asked);
      return HttpResponse.error();
    });
    await openWith(page, [stuck(1), stuck(2)], {}, lost);
    await press('Write to PostEx about 2 parcels');
    await press('Share message');
    await press(mark);

    expect(await screen.findByText('Marked 2 parcels as followed up.')).toBeOnTheScreen();
    expect(screen.queryByText(/may not have worked|other news/)).not.toBeOnTheScreen();
    await press('Done');
    expect(await screen.findByText('Nothing to ask about now')).toBeOnTheScreen();
  });

  it('forgets the error once the message is sent again', async () => {
    const down = post('/api/ops/followups', () => HttpResponse.json({}, { status: 500 }));
    await openWith(page, [stuck(1), stuck(2)], {}, down);
    await press('Write to PostEx about 2 parcels');
    await press('Share message');
    await press(mark);
    await screen.findByText(/may not have worked/);

    await press('Share message');

    await waitFor(() => expect(screen.queryByText(/may not have worked/)).not.toBeOnTheScreen());
    expect(await button(mark)).toBeOnTheScreen();
  });

  it.each([
    [page, '/api/ops/orders', 'Could not load your parcels'],
    ['/follow-ups/write?tracking=PX-1', '/api/ops/orders', 'Could not load your parcels'],
    [
      '/follow-ups/write?tracking=PX-1',
      '/api/ops/service',
      "Could not get the courier's contact details",
    ],
  ])('offers another try on %s without %s', async (path, broken, title) => {
    let isDown = true;
    const down = get(broken, () =>
      isDown ? HttpResponse.json({ error: 'Down' }, { status: 503 }) : undefined,
    );
    await openWith(path, [stuck(1)], {}, down);
    await button('Try again');
    expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
    isDown = false;

    await press('Try again');

    expect(await screen.findByText(/#1 ·|1 parcel ·/)).toBeOnTheScreen();
  });

  it('writes nothing about parcels that have moved on', async () => {
    await openWith('/follow-ups/write?tracking=PX-1', [asked(stuck(1))]);

    expect(await screen.findByText('These parcels moved on.')).toBeOnTheScreen();
  });
});

describe('while the parcels are read again by themselves', () => {
  const slowly = { hold: null as Promise<void> | null };
  const list = get('/api/ops/orders', async () => {
    reads += 1;
    if (slowly.hold) await slowly.hold;
    return HttpResponse.json({ rows, counts: {} });
  });
  const readAgainSlowly = async () => {
    let answer = () => {};
    slowly.hold = new Promise<void>((resolve) => (answer = resolve));
    const before = reads;
    await act(() => focusManager.setFocused(false));
    await act(() => focusManager.setFocused(true));
    await waitFor(() => expect(reads).toBeGreaterThan(before));
    return () => {
      slowly.hold = null;
      answer();
    };
  };
  const isBusyThenFree = async (name: string, answer: () => void) => {
    await waitFor(() => expect(screen.getByRole('button', { name })).toBeBusy());
    answer();
    await waitFor(() => expect(screen.getByRole('button', { name })).toBeEnabled());
  };
  afterEach(() => act(() => focusManager.setFocused(undefined)));

  it('shows the button that writes the message as busy', async () => {
    await openWith(page, [stuck(1)], {}, list);
    expect(await button('Write to PostEx about 1 parcel')).toBeEnabled();

    await isBusyThenFree('Write to PostEx about 1 parcel', await readAgainSlowly());
  });

  it('shows the ways to send the message as busy', async () => {
    await openWith(page, [stuck(1)], {}, list);
    await press('Write to PostEx about 1 parcel');
    expect(await button('Share message')).toBeEnabled();

    await isBusyThenFree('Share message', await readAgainSlowly());
  });
});

describe('leaving the message about several parcels', () => {
  const isAboutLeaving = (question: string) => /^(Discard|Leave)/.test(question);
  const write = async (...handlers: Parameters<typeof server.use>) => {
    await openWith(page, [stuck(1), stuck(2)], {}, ...handlers);
    await press('Write to PostEx about 2 parcels');
    return message();
  };
  const isGone = () =>
    waitFor(() => expect(screen.queryByLabelText('Message')).not.toBeOnTheScreen());

  it('asks before the changes to it are lost', async () => {
    const questions = answerQuestions(false);
    await fireEvent.changeText(await write(), 'My words');

    await press('Back');

    await waitFor(() => expect(questions).toHaveLength(1));
    expect(questions[0]).toMatch(/^Discard your changes to the message\?/);
    expect(await message()).toHaveDisplayValue('My words');
  });

  it('leaves once the changes may be discarded', async () => {
    answerQuestions(true);
    await fireEvent.changeText(await write(), 'My words');

    await press('Back');

    await isGone();
    expect(await tick(1)).toBeOnTheScreen();
  });

  it('leaves without asking when nothing was changed', async () => {
    const questions = answerQuestions(true);
    await write();

    await press('Back');

    await isGone();
    expect(questions).toEqual([]);
  });

  it('leaves without asking once it was handed to another app', async () => {
    const questions = answerQuestions(true);
    await fireEvent.changeText(await write(), 'My words');
    await press('Share message');
    await button(mark);

    await press('Back');

    await isGone();
    expect(questions).toEqual([]);
  });

  it('goes back to the parcels once marked, without asking', async () => {
    const questions = answerQuestions(true);
    await fireEvent.changeText(await write(), 'My words');
    await press('Share message');

    await press(mark);

    await waitFor(() => expect(sent).toHaveLength(1));
    await isGone();
    expect(questions.filter(isAboutLeaving)).toEqual([]);
  });

  it('asks before leaving while it is being marked', async () => {
    const questions = answerQuestions(false);
    let finish = () => {};
    const waits = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const slow = post('/api/ops/followups', async () => {
      await waits;
      return HttpResponse.json({ ok: true, count: 2 });
    });
    await write(slow);
    await press('Share message');
    await press(mark);
    await waitFor(() => expect(screen.getByRole('button', { name: mark })).toBeDisabled());

    await press('Back');

    await waitFor(() => expect(questions).toHaveLength(1));
    expect(questions[0]).toMatch(/^Leave while it is being marked\?/);
    expect(screen.getByLabelText('Message')).toBeOnTheScreen();
    finish();
  });

  it('starts again with the latest without asking, as the message is no longer right', async () => {
    const questions = answerQuestions(true);
    await fireEvent.changeText(await write(), 'My words');
    rows = [stuck(1), asked(stuck(2))];
    await act(() => focusManager.setFocused(false));
    await act(() => focusManager.setFocused(true));
    await press('Start again with the latest');

    expect(await tick(1)).toBeOnTheScreen();
    expect(questions).toEqual([]);
    await act(() => focusManager.setFocused(undefined));
  });
});
