import { HttpResponse } from 'msw';
import { Linking } from 'react-native';
import { focusManager } from '@tanstack/react-query';

import { questions } from '@/shared/ui';

import { act, fireEvent, openApp, screen, waitFor } from './support/app';
import { phoneNotifications as phone } from './support/phoneNotifications';
import { savedItems } from './support/secureStore';
import { get, me, meAs, orderList, post, put, remove, reply, server } from './support/server';

const CHOICE = 'marginkite.notifications';
const chosen = (kinds: string[], userId = 'u1') =>
  savedItems.set(CHOICE, JSON.stringify({ userId, kinds, address: 'ExponentPushToken[phone-1]' }));
const savedKinds = () => JSON.parse(savedItems.get(CHOICE) ?? '{}').kinds;

const toggle = (name: string) => screen.findByRole('switch', { name });
const turn = async (name: string, isOn: boolean) =>
  fireEvent(await toggle(name), 'valueChange', isOn);

const answerQuestion = (yes: boolean) => act(() => questions.current()?.answer(yes));

/** Collects what the server is asked to send to this phone. */
function answerDevice() {
  const asked: unknown[] = [];
  server.use(
    put('/api/push/device', async ({ request }) => {
      const body = (await request.json()) as { kinds: string[] };
      asked.push({ ...body, login: request.headers.get('authorization') });
      return HttpResponse.json({ kinds: body.kinds });
    }),
    remove('/api/push/device', async ({ request }) => {
      asked.push({ forget: await request.json() });
      return HttpResponse.json({ ok: true });
    }),
  );
  return asked;
}

const phone1 = 'ExponentPushToken[phone-1]';

beforeEach(() => {
  savedItems.set('marginkite.session', 'tok-1');
  phone.allowInThisBuild();
  server.use(get('/api/me', reply(me)));
});
afterEach(() => focusManager.setFocused(undefined));

describe('choosing notifications', () => {
  it('opens from the account page', async () => {
    await openApp('/account');
    await fireEvent.press(await screen.findByRole('button', { name: 'Notifications' }));
    expect(await toggle('New orders')).not.toBeChecked();
  });

  it('is not offered by a version that cannot get any', async () => {
    jest.restoreAllMocks();
    await openApp('/account');
    expect(await screen.findByText('sana@example.com')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Notifications' })).toBeNull();
  });

  it('asks the phone only once something is switched on, and tells the server', async () => {
    const asked = answerDevice();
    await openApp('/notifications');
    await toggle('New orders');
    expect(phone.timesAsked).toBe(0);

    await turn('New orders', true);

    await waitFor(() => expect(screen.getByLabelText('New orders')).toBeChecked());
    expect(phone.timesAsked).toBe(1);
    expect(asked).toEqual([{ token: phone1, kinds: ['orders'], login: 'Bearer tok-1' }]);
    await waitFor(() => expect(savedKinds()).toEqual(['orders']));
  });

  it('keeps the other choices when one changes', async () => {
    const asked = answerDevice();
    phone.permission = { granted: true, canAskAgain: false };
    chosen(['orders']);
    await openApp('/notifications');
    await waitFor(() => expect(asked).toHaveLength(1));

    await turn('Orders that need you', true);

    await waitFor(() => expect(asked).toHaveLength(2));
    expect(asked[1]).toMatchObject({ kinds: ['orders', 'attention'] });
  });

  it('has the server forget the phone when the last one is switched off', async () => {
    const asked = answerDevice();
    phone.permission = { granted: true, canAskAgain: false };
    chosen(['orders']);
    await openApp('/notifications');
    await waitFor(() => expect(asked).toHaveLength(1));

    await turn('New orders', false);

    await waitFor(() => expect(asked).toHaveLength(2));
    expect(asked[1]).toEqual({ forget: { token: phone1 } });
    await waitFor(() => expect(savedKinds()).toEqual([]));
  });

  it('says where to allow it when the person refuses, and follows a change made there', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    phone.answer = { granted: false, canAskAgain: false };
    await openApp('/notifications');
    await turn('New orders', true);

    await fireEvent.press(await screen.findByRole('button', { name: 'Open phone settings' }));
    expect(openSettings).toHaveBeenCalled();
    expect(savedItems.has(CHOICE)).toBe(false);

    phone.permission = { granted: true, canAskAgain: false };
    await act(() => focusManager.setFocused(false));
    await act(() => focusManager.setFocused(true));
    expect(await toggle('New orders')).not.toBeChecked();
  });

  it.each([
    [
      'the server cannot send any yet',
      reply({ error: 'Not found' }, 404),
      'MarginKite cannot send notifications yet.',
    ],
    ['the server is down', reply({}, 500), 'MarginKite had a problem. Try again shortly.'],
    ['there is no connection', () => HttpResponse.error(), /Could not reach MarginKite/],
  ])('switches back when %s', async (_case, answer, message) => {
    server.use(put('/api/push/device', answer));
    await openApp('/notifications');
    await turn('New orders', true);

    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(await toggle('New orders')).not.toBeChecked();
    expect(savedItems.has(CHOICE)).toBe(false);
  });

  it('says so when the phone cannot be reached', async () => {
    phone.address = undefined;
    await openApp('/notifications');
    await turn('New orders', true);
    expect(await screen.findByText(/could not be set up for notifications/)).toBeOnTheScreen();
  });

  it('offers what the role may hear', async () => {
    const only = (role: string) => {
      const as = meAs(role);
      return { ...as, stores: [{ ...me.stores[0], role }] };
    };
    server.use(get('/api/me', reply(only('manager'))));
    const app = await openApp('/notifications');
    expect(await toggle('Answers to your requests')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Requests for approval')).toBeNull();
    await app.unmount();

    server.use(get('/api/me', reply(only('inventory'))));
    await openApp('/notifications');
    expect(await screen.findByText('Nothing to be told about')).toBeOnTheScreen();
  });
});

describe('at the next start', () => {
  it('tells the server again, with the address the phone has now', async () => {
    const asked = answerDevice();
    phone.permission = { granted: true, canAskAgain: false };
    phone.address = 'ExponentPushToken[phone-2]';
    chosen(['orders']);
    await openApp('/account');
    await waitFor(() => expect(asked).toMatchObject([{ token: 'ExponentPushToken[phone-2]' }]));
  });

  it("does nothing with someone else's choice, or without permission", async () => {
    const asked = answerDevice();
    phone.permission = { granted: true, canAskAgain: false };
    chosen(['orders'], 'u2');
    const app = await openApp('/notifications');
    expect(await toggle('New orders')).not.toBeChecked();
    await app.unmount();

    phone.permission = { granted: false, canAskAgain: true };
    chosen(['orders']);
    await openApp('/notifications');
    expect(await toggle('New orders')).not.toBeChecked();
    expect(asked).toEqual([]);
  });
});

describe('until the server knows what this phone wants', () => {
  const comeBack = async () => {
    await act(() => focusManager.setFocused(false));
    await act(() => focusManager.setFocused(true));
  };

  it('says that nothing may arrive, and tries again when the app comes back', async () => {
    phone.permission = { granted: true, canAskAgain: false };
    chosen(['orders']);
    server.use(put('/api/push/device', reply({}, 500)));
    await openApp('/notifications');
    expect(await screen.findByText('Nothing may arrive on this phone')).toBeOnTheScreen();

    const asked = answerDevice();
    await comeBack();
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(await toggle('New orders')).toBeChecked();
  });

  it('is told once the person allows it in the phone settings', async () => {
    const asked = answerDevice();
    phone.permission = { granted: false, canAskAgain: false };
    chosen(['orders']);
    await openApp('/notifications');
    await screen.findByRole('button', { name: 'Open phone settings' });
    expect(asked).toEqual([]);

    phone.permission = { granted: true, canAskAgain: false };
    await comeBack();
    expect(await toggle('New orders')).toBeChecked();
    expect(asked).toHaveLength(1);
  });

  it('is told the choice before once more after a change that failed', async () => {
    phone.permission = { granted: true, canAskAgain: false };
    chosen(['orders']);
    const asked: string[][] = [];
    server.use(
      put('/api/push/device', async ({ request }) => {
        const { kinds } = (await request.json()) as { kinds: string[] };
        asked.push(kinds);
        return kinds.length > 1 ? HttpResponse.error() : HttpResponse.json({ kinds });
      }),
    );
    await openApp('/notifications');
    await turn('Orders that need you', true);
    await waitFor(() => expect(asked).toEqual([['orders'], ['orders', 'attention'], ['orders']]));
    await waitFor(() => expect(screen.getByLabelText('Orders that need you')).not.toBeChecked());
  });
});

it('stops on the phone itself after logging out, which the server may not hear of', async () => {
  server.use(post('/auth/logout', () => HttpResponse.error()));
  await openApp('/account');
  await screen.findByText('sana@example.com');
  expect(phone.timesStopped).toBe(0);
  await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));
  await waitFor(() => expect(phone.timesStopped).toBe(1));
});

describe('pressing a notification', () => {
  const orders = () => server.use(get('/api/ops/orders', reply(orderList)));

  it('opens the orders that need someone', async () => {
    orders();
    const app = await openApp('/account');
    await screen.findByText('sana@example.com');
    await phone.press({ kind: 'attention', storeId: 's1' });
    await waitFor(() => expect(app.getPathname()).toBe('/orders'));
    expect(app.getSearchParams()).toMatchObject({ stage: 'flagged' });
  });

  it('opens the order, also when that press started the app', async () => {
    server.use(get('/api/ops/orders/1042', reply({ error: 'x' }, 400)));
    await phone.press({ kind: 'orders', storeId: 's1', orderId: '1042' });
    const app = await openApp('/account');
    await waitFor(() => expect(app.getPathname()).toBe('/order/1042'));
  });

  it('opens the store it is about first', async () => {
    let current = me;
    orders();
    server.use(
      get('/api/me', () => HttpResponse.json(current)),
      post('/api/stores/switch', async ({ request }) => {
        expect(await request.json()).toEqual({ storeId: 's2' });
        current = { ...me, store: { ...me.store, id: 's2', name: 'Second Shop' } };
        return HttpResponse.json({ ok: true });
      }),
    );
    const app = await openApp('/account');
    await screen.findByText('sana@example.com');
    await phone.press({ kind: 'attention', storeId: 's2' });
    expect(await screen.findByText('Open Second Shop?')).toBeOnTheScreen();
    expect(current.store.id).toBe('s1');
    await answerQuestion(true);
    await waitFor(() => expect(app.getPathname()).toBe('/orders'));
    expect(current.store.id).toBe('s2');
  });

  it('stays in the open store when the person says no', async () => {
    const app = await openApp('/account');
    await screen.findByText('sana@example.com');
    await phone.press({ kind: 'attention', storeId: 's2' });
    await screen.findByText('Open Second Shop?');
    await answerQuestion(false);
    await waitFor(() => expect(screen.queryByText('Open Second Shop?')).toBeNull());
    expect(app.getPathname()).toBe('/account');
  });

  it.each([
    ['a store they left', { kind: 'orders', storeId: 's9', orderId: '1' }],
    ['something this version does not know', { kind: 'later', storeId: 's1' }],
    ['a page made up by someone else', { kind: 'orders', storeId: 's1', orderId: '../login' }],
    ['nothing', undefined],
  ])('stays where it is for %s', async (_case, data) => {
    const app = await openApp('/account');
    await screen.findByText('sana@example.com');
    await phone.press(data);
    await act(async () => {});
    expect(app.getPathname()).toBe('/account');
  });
});

it('reads the orders again when one is told about while the list is open', async () => {
  let reads = 0;
  server.use(
    get('/api/ops/orders', () => {
      reads += 1;
      return HttpResponse.json(orderList);
    }),
  );
  await openApp('/orders');
  await waitFor(() => expect(reads).toBeGreaterThan(0));
  await screen.findByText(/^#1042 /);
  const before = reads;
  await phone.receive();
  await waitFor(() => expect(reads).toBeGreaterThan(before));
});
