import { fireEvent, screen, waitFor } from './support/app';
import { action, answerQuestions, newOrder, open, press, store } from './support/orderActions';

const attempt = {
  label: 'Customer not answering',
  at: '2026-01-17T06:00:00Z',
  latest: 'Delivery Under Review',
  count: 2,
  open: true,
  canAdvise: true,
  courier: 'postex',
  returnBy: '2026-01-19T06:00:00Z' as string | null,
  advice: undefined as object | undefined,
};
const failed = {
  ...newOrder,
  stage: 'in_transit',
  confirmed: true,
  booked: true,
  fulfilled: true,
  tracking: 'PX-889',
  px: { status: 'Delivery Under Review', group: 'transit', amount: 4500 },
  address: null,
  attempt,
};
const requested = {
  ...failed,
  attempt: { ...attempt, open: false, advice: { at: '2026-01-17T09:00:00Z', remarks: 'Call' } },
};
const reply = { ok: true, tracking: 'PX-889', status: 'Re-Attempt Requested', warning: null };
const ask = 'Ask to deliver again';

describe('a failed delivery', () => {
  it('says why, and that the courier waits for an answer', async () => {
    await open('/order/1042', failed);

    expect(await screen.findByText('Customer not answering · 2 attempts')).toBeOnTheScreen();
    expect(screen.getByText(/PostEx starts the return around .*19/)).toBeOnTheScreen();
  });

  it('asks for another attempt, with a note for the rider', async () => {
    const asked = answerQuestions(true);
    const reattempt = action('reattempt', reply, 200, requested);
    await open('/order/1042', failed, reattempt.handler);
    await press(ask);
    await fireEvent.changeText(
      await screen.findByLabelText('Note for the rider (optional)'),
      ' Call first ',
    );

    await press('Send request');

    expect(await screen.findByText(/PostEx was asked to deliver PX-889 again/)).toBeVisible();
    expect(await screen.findByText(/Another attempt was requested/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: ask })).not.toBeOnTheScreen();
    expect(asked[0]).toMatch(/PX-889.*Rs 4,500.*Note: Call first/s);
    expect(reattempt.sent).toEqual([{ remarks: 'Call first' }]);
    expect(reattempt.requestIds[0]).toBeTruthy();
  });

  it('passes on a warning that the parcel is being returned', async () => {
    answerQuestions(true);
    const warning = 'PostEx now shows "Return". Call PostEx right away.';
    const reattempt = action('reattempt', { ...reply, warning });
    await open('/order/1042/reattempt', failed, reattempt.handler);

    await press('Send request');

    expect(await screen.findByText(/Call PostEx right away/)).toBeOnTheScreen();
    expect(screen.getByText('Check this order')).toBeOnTheScreen();
  });

  it('sends nothing when someone else already asked', async () => {
    answerQuestions(true);
    const reattempt = action('reattempt', reply);
    await open('/order/1042/reattempt', failed, reattempt.handler);
    await screen.findByRole('button', { name: 'Send request' });
    store.order = requested;

    await press('Send request');

    expect(await screen.findByText(/changed.*the failed delivery/)).toBeOnTheScreen();
    expect(reattempt.sent).toEqual([]);
  });

  it('keeps the note when the courier does not answer the next read', async () => {
    answerQuestions(true);
    const reattempt = action('reattempt', reply);
    await open('/order/1042/reattempt', failed, reattempt.handler);
    const note = await screen.findByLabelText('Note for the rider (optional)');
    await fireEvent.changeText(note, 'Call first');
    store.order = { ...failed, attempt: null, trackingInfo: { error: 'PostEx did not answer' } };

    await press('Send request');

    expect(await screen.findByText(/Nothing was sent/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Note for the rider (optional)')).toHaveDisplayValue('Call first');
    expect(reattempt.sent).toEqual([]);
  });

  it('keeps the note when the courier refuses', async () => {
    answerQuestions(true);
    const refusal = { error: 'PostEx is not accepting a re-attempt yet' };
    await open('/order/1042/reattempt', failed, action('reattempt', refusal, 400).handler);
    const note = await screen.findByLabelText('Note for the rider (optional)');
    await fireEvent.changeText(note, 'Call first');

    await press('Send request');

    expect(await screen.findByText(/not accepting a re-attempt yet/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Note for the rider (optional)')).toHaveDisplayValue('Call first');
  });

  it('says when PostEx will take a request, before it does', async () => {
    await open('/order/1042', {
      ...failed,
      attempt: { ...attempt, canAdvise: false, returnBy: null },
    });

    expect(await screen.findByText(/once PostEx moves the parcel/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: ask })).not.toBeOnTheScreen();
  });

  it('sends you to a courier that takes no requests from here', async () => {
    const tcs = { ...attempt, canAdvise: false, courier: 'tcs', returnBy: null };
    await open('/order/1042', { ...failed, courierName: 'TCS', attempt: tcs });

    expect(await screen.findByText(/Ask TCS directly/)).toBeOnTheScreen();
  });

  it('shows an attempt that was dealt with as history, with no button', async () => {
    const past = { ...attempt, open: false, canAdvise: false, returnBy: null };
    await open('/order/1042', { ...failed, attempt: past });

    expect(await screen.findByText('Earlier failed delivery')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: ask })).not.toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByText(/is waiting/)).not.toBeOnTheScreen());
  });
});
