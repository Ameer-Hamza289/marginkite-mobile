import { Linking, Share } from 'react-native';
import { HttpResponse, type JsonBodyType } from 'msw';

import { questions } from '@/shared/ui';

import { fireEvent, screen, waitFor } from './support/app';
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
const page = '/order/1042/follow-up';

const contacts = (settings: object = {}) =>
  get('/api/ops/service', reply({ autoBook: false, settings, contactDefaults }));

function followUps(status = 200, body: JsonBodyType = { ok: true, count: 1 }) {
  const sent: unknown[] = [];
  const handler = post('/api/ops/followups', async ({ request }) => {
    sent.push(await request.json());
    if (status === 200) store.order = asked;
    return HttpResponse.json(body, { status });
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
/** The button can be pressed again. */
const finished = (name: string) =>
  waitFor(() => expect(screen.getByRole('button', { name })).toBeEnabled());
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
  it('sends the message as the person changed it, and remembers it', async () => {
    const question = answerQuestions(true);
    const { sent, handler } = followUps();
    await open(page, waiting, handler, contacts({ postexWhatsapp: '042 111 222333' }));
    const written = (await message()).props.value as string;
    expect(written).toMatch(/Tracking: PX-889\nOrder: #1042\nCity: Lahore\nCOD: Rs 4,500/);
    expect(written).toMatch(/It has been at your Lahore hub since Jan 15/);
    expect(written).toMatch(/Pearl House\nEmail: care@example.com\nContact: 0300 1112223$/);
    await fireEvent.changeText(await message(), 'Where is it? 100% & more');

    await press('WhatsApp PostEx');

    expect(await screen.findByText(/You followed up/)).toBeOnTheScreen();
    expect(openURL.mock.calls[0]?.[0]).toMatch(/^https:\/\/wa\.me\/9242111222333\?text=[^&]*$/);
    expect(text(openURL.mock.calls[0]?.[0])).toMatch(
      /\*Follow-up: .*PX-889.*\*\n\nWhere is it\? 100% & more$/,
    );
    expect(question[0]).toMatch(/Did you send it\?/);
    const { kind, title } = followup;
    expect(sent).toEqual([
      { channel: 'whatsapp', items: [{ tracking: 'PX-889', kind, title, order: '#1042' }] },
    ]);
  });

  it('writes an email when that is what the store has saved', async () => {
    answerQuestions(true);
    const { sent, handler } = followUps();
    await open(page, waiting, handler, contacts({ postexEmail: 'help@example.com' }));

    await press('Email PostEx');

    await waitFor(() => expect(sent).toMatchObject([{ channel: 'email' }]));
    expect(text(openURL.mock.calls[0]?.[0])).toMatch(
      /^mailto:help@example\.com\?subject=Follow-up: .*&body=Assalam/,
    );
  });

  it('shares the message, and says how to reach PostEx quicker, when nothing is saved', async () => {
    answerQuestions(true);
    const { sent, handler } = followUps();
    await open(page, waiting, handler, contacts());
    expect(await screen.findByText(/Save the WhatsApp number or email/)).toBeOnTheScreen();

    await press('Share message');

    await waitFor(() => expect(sent).toMatchObject([{ channel: 'copy' }]));
    expect(share.mock.calls[0]?.[0]).toMatchObject({ message: expect.stringMatching(/PX-889/) });
  });

  it('does not write to PostEx about the parcel of another courier', async () => {
    const tcs = { ...waiting, courier: 'tcs', courierName: 'TCS' };
    await open(page, tcs, contacts({ postexWhatsapp: '0300 7654321' }));

    expect(await screen.findByRole('button', { name: 'Share message' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /PostEx/ })).not.toBeOnTheScreen();
    expect(screen.queryByText(/Save the WhatsApp/)).not.toBeOnTheScreen();
  });

  it('remembers nothing when the person says it was not sent', async () => {
    answerQuestions(false);
    const { sent, handler } = followUps();
    await open(page, waiting, handler, contacts());
    await fireEvent.changeText(await message(), 'My words');

    await press('Share message');
    await waitFor(() => expect(questions.ask).toHaveBeenCalled());
    await finished('Share message');

    expect(sent).toEqual([]);
    expect(await message()).toHaveDisplayValue('My words');
  });

  it('asks nothing when the menu is closed without sharing', async () => {
    const question = answerQuestions(true);
    share.mockResolvedValue({ action: Share.dismissedAction, activityType: undefined });
    const { sent, handler } = followUps();
    await open(page, waiting, handler, contacts());

    await press('Share message');
    await waitFor(() => expect(share).toHaveBeenCalled());
    await finished('Share message');

    expect(question).toEqual([]);
    expect(sent).toEqual([]);
  });

  it('does not ask whether it was sent when no app could open it', async () => {
    const question = answerQuestions(true);
    openURL.mockRejectedValue(new Error('no app'));
    const { sent, handler } = followUps();
    await open(page, waiting, handler, contacts({ postexWhatsapp: '0300 7654321' }));

    await press('WhatsApp PostEx');
    await finished('WhatsApp PostEx');

    expect(question).toEqual([]);
    expect(sent).toEqual([]);
  });

  it('opens the message once when pressed twice', async () => {
    // The menu stays open, so the first press has not ended when the second one comes.
    share.mockReturnValue(new Promise(() => {}));
    await open(page, waiting, contacts());
    const shareButton = await button('Share message');
    await waitFor(() => expect(shareButton).toBeEnabled());

    await fireEvent.press(shareButton);
    await fireEvent.press(shareButton);

    expect(share).toHaveBeenCalledTimes(1);
  });

  it('keeps the message and says it was not remembered when the server fails', async () => {
    answerQuestions(true);
    const { handler } = followUps(500, { error: 'Database is down' });
    await open(page, waiting, handler, contacts());
    await fireEvent.changeText(await message(), 'My words');

    await press('Share message');

    expect(await screen.findByText(/#1042 is not marked as followed up/)).toBeOnTheScreen();
    expect(screen.getByText(/do not need to send it again/)).toBeOnTheScreen();
    expect(await message()).toHaveDisplayValue('My words');
  });

  it('offers another try when it is not known who signs', async () => {
    let isDown = true;
    const service = get('/api/ops/service', () =>
      isDown
        ? HttpResponse.json({ error: 'Down' }, { status: 503 })
        : HttpResponse.json({ settings: {}, contactDefaults }),
    );
    await open(page, waiting, service);
    await screen.findByRole('button', { name: 'Try again' });
    isDown = false;

    await press('Try again');

    expect(await message()).toBeOnTheScreen();
  });

  it('says when there is nothing to ask', async () => {
    await open(page, { ...waiting, followup: null }, contacts());

    expect(await screen.findByText('There is nothing to follow up on now.')).toBeOnTheScreen();
  });
});
