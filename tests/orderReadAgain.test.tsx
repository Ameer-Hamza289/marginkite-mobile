import { focusManager } from '@tanstack/react-query';
import { HttpResponse } from 'msw';

import { act, screen, waitFor } from './support/app';
import { button, newOrder, open, store } from './support/orderActions';
import { get, reply } from './support/server';

/** Answers the order like the server, but holds every read while `hold` is set. */
const slowly = { hold: null as Promise<void> | null };
const read = get('/api/ops/orders/1042', async () => {
  store.reads += 1;
  if (slowly.hold) await slowly.hold;
  return HttpResponse.json(store.order as object);
});

/** Starts a read again, as the app does when it comes back to the front, and holds its answer. */
async function readAgainSlowly() {
  let answer = () => {};
  slowly.hold = new Promise<void>((resolve) => (answer = resolve));
  const { reads } = store;
  await act(() => focusManager.setFocused(false));
  await act(() => focusManager.setFocused(true));
  await waitFor(() => expect(store.reads).toBeGreaterThan(reads));
  return () => {
    slowly.hold = null;
    answer();
  };
}

afterEach(() => act(() => focusManager.setFocused(undefined)));

// The buttons cannot be pressed until the order is the latest; without a sign they just look broken.
it('shows the order actions as busy while the order is read again by itself', async () => {
  await open('/order/1042', newOrder, read);
  expect(await button('Confirm order')).toBeEnabled();

  const answer = await readAgainSlowly();

  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm order' })).toBeBusy());
  answer();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm order' })).toBeEnabled());
  expect(screen.getByRole('button', { name: 'Confirm order' })).not.toBeBusy();
});

it('shows the ways to send a follow-up as busy while the order is read again', async () => {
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
    followup: {
      kind: 'hub',
      title: 'Not sent out for delivery',
      since: '2026-01-15T06:00:00Z',
      idleHours: 53,
      latest: 'Arrived at Lahore',
      sent: [],
      due: true,
    },
  };
  const contactDefaults = { name: 'Pearl House', email: '', phone: '' };
  const service = get(
    '/api/ops/service',
    reply({ autoBook: false, settings: {}, contactDefaults }),
  );
  await open('/order/1042/follow-up', waiting, read, service);
  expect(await button('Share message')).toBeEnabled();

  const answer = await readAgainSlowly();

  await waitFor(() => expect(screen.getByRole('button', { name: 'Share message' })).toBeBusy());
  answer();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Share message' })).toBeEnabled());
});
