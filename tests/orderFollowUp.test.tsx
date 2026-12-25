import { AccessibilityInfo, Linking, Share } from 'react-native';
import { focusManager } from '@tanstack/react-query';
import { HttpResponse } from 'msw';

import { act, fireEvent, screen, waitFor, within } from './support/app';
import { answerQuestions, button, newOrder, open, press, store } from './support/orderActions';
import { get, post, reply } from './support/server';

const followup = {
  kind: 'hub',
  title: 'Not sent out for delivery',
  since: '2026-01-15T06:00:00Z',
  idleHours: 53,
  latest: 'Arrived at Lahore',
  sent: [] as object[],
  due: true,
};
const waiting = {
  ...newOrder,
  stage: 'in_transit',
  confirmed: true,
  booked: true,
  fulfilled: true,
  tracking: 'PX-889',
  courier: 'postex',
  courierName: 'PostEx',
  px: { status: 'Arrived', group: 'transit', amount: 4500, city: 'Lahore' },
  address: null,
  followup: followup as object | null,
};
const asked = {
  ...waiting,
  followup: { ...followup, due: false, sent: [{ at: '2026-01-17T06:00:00Z' }] },
};
const contactDefaults = { name: 'Pearl House', email: 'care@example.com', phone: '0300 1112223' };
const mark = 'Mark as followed up';
const page = '/order/1042/follow-up';

const contacts = (settings: object = {}) =>
  get('/api/ops/service', reply({ autoBook: false, settings, contactDefaults }));

function followUps() {
  const sent: unknown[] = [];
  const handler = post('/api/ops/followups', async ({ request }) => {
    sent.push(await request.json());
    store.order = asked;
    return HttpResponse.json({ ok: true, count: 1 });
  });
  return { sent, handler };
}

const openURL = jest.spyOn(Linking, 'openURL');
const share = jest.spyOn(Share, 'share');

beforeEach(() => {
  openURL.mockReset().mockResolvedValue(undefined);
  share.mockReset().mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
});

const message = () => screen.findByLabelText('Message');
const text = (url: string | undefined) => decodeURIComponent(url ?? '');

describe('a parcel the courier does nothing with', () => {
  it('says so on the order, and opens the message', async () => {
    await open('/order/1042', waiting, contacts());

    expect(await screen.findByText('No news from PostEx for 2 days.')).toBeOnTheScreen();
    expect(screen.getByText('Latest: Arrived at Lahore')).toBeOnTheScreen();
    await press('Follow up');

    expect(await message()).toBeOnTheScreen();
  });

  it('shows when the courier was last asked', async () => {
    await open('/order/1042', asked, contacts());

    expect(await screen.findByText(/You followed up Jan 17/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Follow up again' })).toBeOnTheScreen();
  });

  it('is not mentioned while the parcel moves', async () => {
    await open('/order/1042', { ...waiting, followup: null }, contacts());

    expect(await screen.findByText('Parcel')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Follow up/ })).not.toBeOnTheScreen();
  });
});

describe('writing to the courier', () => {
  it('sends the message as the person changed it, and marks the order once told', async () => {
    const { sent, handler } = followUps();
    await open(page, waiting, handler, contacts({ postexWhatsapp: '042 111 222333' }));
    const written = (await message()).props.value as string;
    expect(written).toMatch(/Tracking: PX-889\nOrder: #1042\nCity: Lahore\nCOD: Rs 4,500/);
    expect(written).toMatch(/It has been at your Lahore hub since Jan 15/);
    expect(written).toMatch(/Pearl House\nEmail: care@example.com\nContact: 0300 1112223$/);
    await fireEvent.changeText(await message(), 'Where is it? 100% & more');

    await press('WhatsApp PostEx');
    expect(await screen.findByText('Did you send it?')).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await press(mark);

    expect(await screen.findByText(/You followed up/)).toBeOnTheScreen();
    expect(openURL.mock.calls[0]?.[0]).toMatch(/^https:\/\/wa\.me\/9242111222333\?text=[^&]*$/);
    expect(text(openURL.mock.calls[0]?.[0])).toMatch(
      /\*Follow-up: .*PX-889.*\*\n\nWhere is it\? 100% & more$/,
    );
    const { kind, title } = followup;
    expect(sent).toEqual([
      { channel: 'whatsapp', items: [{ tracking: 'PX-889', kind, title, order: '#1042' }] },
    ]);
  });

  it('asks whether it was sent under the thumb, and says so to a screen reader', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await open(page, waiting, contacts());

    await press('Share message');

    const bar = within(await screen.findByTestId('bottom-bar'));
    expect(await bar.findByRole('button', { name: mark })).toBeOnTheScreen();
    expect(bar.getByRole('button', { name: 'Share message' })).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith('Did you send it?');
  });

  it('writes an email when that is what the store has saved', async () => {
    const { sent, handler } = followUps();
    await open(page, waiting, handler, contacts({ postexEmail: 'help@example.com' }));

    await press('Email PostEx');
    await press(mark);

    await waitFor(() => expect(sent).toMatchObject([{ channel: 'email' }]));
    expect(text(openURL.mock.calls[0]?.[0])).toMatch(
      /^mailto:help@example\.com\?subject=Follow-up: .*&body=Assalam/,
    );
  });

  it('shares the message, and says how to reach PostEx quicker, when nothing is saved', async () => {
    const { sent, handler } = followUps();
    await open(page, waiting, handler, contacts());
    expect(await screen.findByText(/save its full WhatsApp number or its email/)).toBeVisible();

    await press('Share message');
    await press(mark);

    await waitFor(() => expect(sent).toMatchObject([{ channel: 'copy' }]));
    expect(share.mock.calls[0]?.[0]).toMatchObject({ message: expect.stringMatching(/PX-889/) });
  });

  it('leaves out a subject that was cleared', async () => {
    await open(page, waiting, contacts({ postexWhatsapp: '0300 7654321' }));
    await fireEvent.changeText(await message(), 'My words');
    await fireEvent.changeText(screen.getByLabelText('Subject'), ' ');

    await press('Share message');
    await press('WhatsApp PostEx');

    expect(share.mock.calls[0]?.[0]).toEqual({ message: 'My words' });
    expect(text(openURL.mock.calls[0]?.[0])).toMatch(/\?text=My words$/);
  });

  it('does not write to PostEx about the parcel of another courier', async () => {
    const tcs = { ...waiting, courier: 'tcs', courierName: 'TCS' };
    await open(page, tcs, contacts({ postexWhatsapp: '0300 7654321' }));

    expect(await button('Share message')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /PostEx/ })).not.toBeOnTheScreen();
    expect(screen.queryByText(/To write to PostEx/)).not.toBeOnTheScreen();
  });

  it('can be marked when the phone never says how its menu was closed', async () => {
    share.mockReturnValue(new Promise(() => {}));
    await open(page, waiting, contacts());

    await press('Share message');

    expect(await button(mark)).toBeEnabled();
    expect(await button('Share message')).toBeEnabled();
  });

  it('asks nothing when the menu is closed without sharing', async () => {
    share.mockResolvedValue({ action: Share.dismissedAction, activityType: undefined });
    await open(page, waiting, contacts());

    await press('Share message');

    expect(share).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText('Did you send it?')).not.toBeOnTheScreen());
  });

  it('asks nothing when no app could open it', async () => {
    openURL.mockRejectedValue(new Error('no app'));
    await open(page, waiting, contacts({ postexWhatsapp: '0300 7654321' }));

    await press('WhatsApp PostEx');

    expect(openURL).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText('Did you send it?')).not.toBeOnTheScreen());
  });
});

describe('marking it as followed up', () => {
  it.each([
    ['the server fails', () => HttpResponse.json({ error: 'Database is down' }, { status: 500 })],
    ['the server refuses', () => HttpResponse.json({ error: 'No parcels' }, { status: 400 })],
    ['the phone is offline', () => HttpResponse.error()],
    ['the reply makes no sense', () => HttpResponse.json({ hello: 1 })],
  ])('says it may not have worked and offers it again when %s', async (_, failure) => {
    const { sent, handler } = followUps();
    let isDown = true;
    const down = post('/api/ops/followups', () => (isDown ? failure() : undefined));
    await open(page, waiting, down, handler, contacts());
    await fireEvent.changeText(await message(), 'My words');
    await press('Share message');

    await press(mark);

    expect(
      await screen.findByText(/Marking #1042 as followed up may not have worked/),
    ).toBeOnTheScreen();
    expect(await message()).toHaveDisplayValue('My words');
    isDown = false;
    await press(mark);
    expect(await screen.findByText(/You followed up/)).toBeOnTheScreen();
    expect(sent).toHaveLength(1);
    expect(share).toHaveBeenCalledTimes(1);
  });

  it('is done once when pressed twice', async () => {
    let calls = 0;
    const slow = post('/api/ops/followups', () => {
      calls += 1;
      return new Promise<never>(() => {});
    });
    await open(page, waiting, slow, contacts());
    await press('Share message');
    const markButton = await button(mark);

    await fireEvent.press(markButton);
    await fireEvent.press(markButton);

    await waitFor(() => expect(calls).toBe(1));
  });
});

describe('news while the message is being written', () => {
  const readAgain = () => act(() => focusManager.setFocused(true));
  const typeThenHear = async (news: object) => {
    await open(page, waiting, contacts());
    await fireEvent.changeText(await message(), 'My words');
    const { reads } = store;
    store.order = news;
    await act(() => focusManager.setFocused(false));
    await readAgain();
    await waitFor(() => expect(store.reads).toBeGreaterThan(reads));
  };
  afterEach(() => act(() => focusManager.setFocused(undefined)));

  it('keeps the message when the courier does not answer', async () => {
    const error = 'PostEx did not answer';
    await typeThenHear({ ...waiting, followup: null, trackingInfo: { error } });

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Share message' })).toBeEnabled(),
    );
    expect(await message()).toHaveDisplayValue('My words');
    expect(screen.queryByText('This order changed')).not.toBeOnTheScreen();
  });

  it.each([
    ['a colleague asked meanwhile', asked, /the last follow-up/],
    ['the parcel moved', { ...waiting, followup: null }, /the news from the courier/],
  ])('says so when %s', async (_, news, words) => {
    await typeThenHear(news);

    expect(await screen.findByText(words)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Share message' })).toBeDisabled();
  });
});

describe('a message that cannot be written', () => {
  it('offers another try when it is not known who signs', async () => {
    let isDown = true;
    const service = get('/api/ops/service', () =>
      isDown
        ? HttpResponse.json({ error: 'Down' }, { status: 503 })
        : HttpResponse.json({ settings: {}, contactDefaults }),
    );
    await open(page, waiting, service);
    await button('Try again');
    isDown = false;

    await press('Try again');

    expect(await message()).toBeOnTheScreen();
  });

  it('says when there is nothing to ask', async () => {
    await open(page, { ...waiting, followup: null }, contacts());

    expect(await screen.findByText('There is nothing to follow up on now.')).toBeOnTheScreen();
  });

  it('does not say that when the courier did not answer', async () => {
    const trackingInfo = { error: 'Timeout' };
    await open(page, { ...waiting, followup: null, trackingInfo }, contacts());

    expect(await screen.findByText(/PostEx did not answer/)).toBeOnTheScreen();
    expect(screen.queryByText(/nothing to follow up/)).not.toBeOnTheScreen();
  });
});

describe('leaving the message', () => {
  const isAboutLeaving = (asked: string) => /^(Discard|Leave)/.test(asked);

  it('asks before the changes to it are lost', async () => {
    const asked = answerQuestions(false);
    await open(page, waiting, contacts());
    await fireEvent.changeText(await message(), 'My words');

    await press('Back');

    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatch(/^Discard your changes to the message\?/);
    expect(await message()).toHaveDisplayValue('My words');
  });

  it('leaves without asking when nothing was changed', async () => {
    const asked = answerQuestions(true);
    await open(page, waiting, contacts());
    await message();

    await press('Back');

    await waitFor(() => expect(screen.queryByLabelText('Message')).not.toBeOnTheScreen());
    expect(asked).toEqual([]);
  });

  it('leaves without asking once it was handed to another app', async () => {
    const asked = answerQuestions(true);
    await open(page, waiting, contacts());
    await fireEvent.changeText(await message(), 'My words');
    await press('Share message');
    await button(mark);

    await press('Back');

    await waitFor(() => expect(screen.queryByLabelText('Message')).not.toBeOnTheScreen());
    expect(asked).toEqual([]);
  });

  it('goes back to the order once marked, without asking', async () => {
    const asked = answerQuestions(true);
    const { sent, handler } = followUps();
    await open('/order/1042', waiting, handler, contacts());
    await press('Follow up');
    await fireEvent.changeText(await message(), 'My words');
    await press('Share message');

    await press(mark);

    await waitFor(() => expect(sent).toHaveLength(1));
    await waitFor(() => expect(screen.queryByLabelText('Message')).not.toBeOnTheScreen());
    expect(asked.filter(isAboutLeaving)).toEqual([]);
  });

  it('asks before leaving while it is being marked', async () => {
    const asked = answerQuestions(false);
    let finish = () => {};
    const waits = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const slow = post('/api/ops/followups', async () => {
      await waits;
      return HttpResponse.json({ ok: true, count: 1 });
    });
    await open(page, waiting, slow, contacts());
    await press('Share message');
    await press(mark);
    await waitFor(() => expect(screen.getByRole('button', { name: mark })).toBeDisabled());

    await press('Back');

    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatch(/^Leave while it is being marked\?/);
    expect(screen.getByLabelText('Message')).toBeOnTheScreen();
    finish();
  });
});
