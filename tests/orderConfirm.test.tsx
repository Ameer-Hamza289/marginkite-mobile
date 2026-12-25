import { HttpResponse } from 'msw';

import { cities, toBook } from './support/booking';
import { act, screen, waitFor } from './support/app';
import {
  action,
  answerQuestions,
  button,
  newOrder,
  open,
  press,
  service,
  store,
} from './support/orderActions';
import { get, post, reply } from './support/server';

const tap = { stopPropagation: () => undefined, preventDefault: () => undefined };
const confirmed = { ...newOrder, stage: 'to_book', confirmed: true };

describe('confirming an order', () => {
  it('confirms at once when nothing else can happen', async () => {
    const asked = answerQuestions(true);
    const confirm = action('confirm', { ok: true }, 200, confirmed);
    await open('/order/1042', newOrder, confirm.handler);

    await press('Confirm order');

    expect(await screen.findByText('#1042 is confirmed.')).toBeOnTheScreen();
    expect(await button('Undo confirmation')).toBeEnabled();
    expect(confirm.sent).toEqual([{ on: true }]);
    expect(asked).toEqual([]);
  });

  it('says first that auto-booking may book a real parcel', async () => {
    const asked = answerQuestions(true);
    const confirm = action('confirm', { ok: true }, 200, confirmed);
    await open('/order/1042', newOrder, confirm.handler, service(true, true));

    await press('Confirm order');

    await screen.findByText('#1042 is confirmed.');
    expect(asked[0]).toMatch(/Auto-booking is on.*book a parcel.*message the customer/s);
  });

  it('sends nothing when the person says no', async () => {
    const asked = answerQuestions(false);
    const confirm = action('confirm', { ok: true });
    await open('/order/1042', newOrder, confirm.handler, service(true));

    await press('Confirm order');

    await waitFor(() => expect(asked).toHaveLength(1));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Confirm order' })).toBeEnabled(),
    );
    expect(confirm.sent).toEqual([]);
  });

  it('asks when it cannot tell whether auto-booking is on', async () => {
    const asked = answerQuestions(false);
    await open('/order/1042', newOrder, get('/api/ops/service', reply({ error: 'x' }, 500)));

    await press('Confirm order');

    await waitFor(() => expect(asked[0]).toMatch(/Could not check.*auto-booking/));
  });

  it('sends one request for a double tap', async () => {
    const confirm = action('confirm', { ok: true }, 200, confirmed);
    await open('/order/1042', newOrder, confirm.handler);
    const target = await button('Confirm order');
    await waitFor(() => expect(target).toBeEnabled());

    // Both taps land before the screen can redraw the button as switched off.
    await act(async () => {
      target.props.onClick(tap);
      target.props.onClick(tap);
    });

    await screen.findByText('#1042 is confirmed.');
    expect(confirm.sent).toHaveLength(1);
  });

  it('undoes a confirmation', async () => {
    const undo = action('confirm', { ok: true }, 200, newOrder);
    await open('/order/1042', confirmed, undo.handler);

    await press('Undo confirmation');

    expect(await button('Confirm order')).toBeOnTheScreen();
    expect(undo.sent).toEqual([{ on: false }]);
  });

  it('offers no confirmation for an order that is on its way or cancelled', async () => {
    await open('/order/1042', { ...newOrder, stage: 'cancelled' });
    await screen.findByText('Ayesha Khan');

    expect(screen.queryByRole('button', { name: /onfirm/ })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Record an advance' })).not.toBeOnTheScreen();
  });
});

describe('when a change does not clearly succeed', () => {
  it('says a 500 may have gone through, and reads the order again', async () => {
    const confirm = action('confirm', { error: 'Shopify timed out' }, 500, confirmed);
    await open('/order/1042', newOrder, confirm.handler);

    await press('Confirm order');

    expect(
      await screen.findByText(/had a problem\. Try again shortly\. It may still have gone through/),
    ).toBeVisible();
    expect(await button('Undo confirmation')).toBeOnTheScreen();
  });

  it('says a lost connection may have gone through', async () => {
    const lost = post('/api/ops/orders/1042/confirm', () => HttpResponse.error());
    await open('/order/1042', newOrder, lost);

    await press('Confirm order');

    expect(await screen.findByText(/may still have gone through/)).toBeOnTheScreen();
  });

  it('keeps actions off until the order has been read again', async () => {
    const unreadable = { broken: true };
    const confirm = action('confirm', { error: 'Shopify timed out' }, 500, unreadable);
    await open('/order/1042', newOrder, confirm.handler);

    await press('Confirm order');

    expect(await screen.findByText(/does not understand/)).toBeOnTheScreen();
    expect(await button('Confirm order')).toBeDisabled();
  });

  it('says a refusal changed nothing', async () => {
    const confirm = action('confirm', { error: 'This is a sample store' }, 409);
    await open('/order/1042', newOrder, confirm.handler);

    await press('Confirm order');

    expect(await screen.findByText('Not done')).toBeOnTheScreen();
    expect(screen.getByText('This is a sample store')).toBeOnTheScreen();
  });

  it('returns to login when the session has ended', async () => {
    const confirm = action('confirm', { error: 'x' }, 401);
    await open('/order/1042', newOrder, confirm.handler);

    await press('Confirm order');

    expect(await screen.findByText(/session ended/)).toBeOnTheScreen();
  });

  it('keeps actions off while one is running, even after leaving and coming back', async () => {
    let finish = () => {};
    const finished = new Promise<void>((resolve) => (finish = resolve));
    const slow = post('/api/ops/orders/1042/confirm', async () => {
      await finished;
      store.order = confirmed;
      return HttpResponse.json({ ok: true });
    });
    await open('/orders', newOrder, slow);
    await press(/^Order #1042/);
    await press('Confirm order');
    await press('Back');
    await press(/^Order #1042/);

    // Reading the order again also switches actions off, so that has to be over first.
    await waitFor(() => expect(store.reads).toBe(3));
    await act(() => jest.advanceTimersByTimeAsync(500));
    expect(await button('Confirm order')).toBeDisabled();

    finish();
    expect(await button('Undo confirmation')).toBeOnTheScreen();
  });

  it('keeps the booking in the bar below, away from the way back, and leaves the good news on the order', async () => {
    const confirm = action('confirm', { ok: true }, 200, toBook);
    await open('/order/1042', newOrder, confirm.handler, cities());

    await press('Confirm order');
    expect(await screen.findByText('#1042 is confirmed.')).toBeOnTheScreen();
    const names = screen.getAllByRole('button').map(({ props }) => props.accessibilityLabel);
    expect(names).toContain('Undo confirmation');
    expect(names.at(-1)).toBe('Book courier');

    await press('Book courier');
    await button('Book with PostEx');
    expect(screen.queryByText('#1042 is confirmed.')).not.toBeOnTheScreen();
  });
});
