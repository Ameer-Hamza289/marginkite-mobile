import { HttpResponse } from 'msw';

import { savedItems } from './support/secureStore';
import { fireEvent, openApp, screen, waitFor } from './support/app';
import { answerQuestions } from './support/orderActions';
import { get, me, post, reply, server } from './support/server';

const TOKEN_KEY = 'marginkite.session';
const logOut = () => fireEvent.press(screen.getByRole('button', { name: 'Log out' }));

beforeEach(() => savedItems.set(TOKEN_KEY, 'tok-1'));

describe('account', () => {
  it('shows who is signed in and which store is open', async () => {
    server.use(get('/api/me', reply(me)));
    await openApp('/account');

    expect(await screen.findByText('sana@example.com')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Pearl House, open' })).toBeSelected();
  });

  it('switches store and shows the new one', async () => {
    let current = me;
    let asked: unknown;
    server.use(
      get('/api/me', () => HttpResponse.json(current)),
      post('/api/stores/switch', async ({ request }) => {
        asked = await request.json();
        current = { ...me, store: { ...me.store, id: 's2', name: 'Second Shop' } };
        return HttpResponse.json({ ok: true });
      }),
    );
    await openApp('/account');

    await fireEvent.press(await screen.findByRole('button', { name: 'Second Shop' }));

    expect(await screen.findByRole('button', { name: 'Second Shop, open' })).toBeOnTheScreen();
    expect(asked).toEqual({ storeId: 's2' });
  });

  it('asks once when a store is pressed again while it is being switched to', async () => {
    let asked = 0;
    let answer = () => {};
    const held = new Promise<void>((resolve) => (answer = resolve));
    server.use(
      get('/api/me', reply(me)),
      post('/api/stores/switch', async () => {
        asked += 1;
        await held;
        return HttpResponse.json({ ok: true });
      }),
    );
    await openApp('/account');
    const other = () => screen.getByRole('button', { name: 'Second Shop' });

    await fireEvent.press(await screen.findByRole('button', { name: 'Second Shop' }));
    await waitFor(() => expect(other()).toBeBusy());
    await fireEvent.press(other());
    answer();
    await waitFor(() => expect(other()).not.toBeBusy());

    expect(asked).toBe(1);
  });

  it('keeps the old store open and says why when switching is refused', async () => {
    server.use(
      get('/api/me', reply(me)),
      post('/api/stores/switch', reply({ error: 'You are not a member of that store' }, 403)),
    );
    await openApp('/account');

    await fireEvent.press(await screen.findByRole('button', { name: 'Second Shop' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/not a member/);
    expect(screen.getByRole('button', { name: 'Pearl House, open' })).toBeOnTheScreen();
  });

  it('shows the only store as a plain name, with nothing to switch to', async () => {
    server.use(get('/api/me', reply({ ...me, stores: [me.stores[0]] })));
    await openApp('/account');

    expect(await screen.findByText('Pearl House')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Pearl House/ })).not.toBeOnTheScreen();
  });

  it('explains an account that has no store yet', async () => {
    server.use(get('/api/me', reply({ ...me, stores: [], store: null, connections: null })));
    await openApp('/account');

    expect(await screen.findByText(/create one on the MarginKite website/)).toBeOnTheScreen();
  });

  it('offers to try again, and still to log out, when the account cannot be loaded', async () => {
    server.use(get('/api/me', reply({ error: 'Database is busy' }, 500)));
    await openApp('/account');

    expect(await screen.findByText('Database is busy')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeOnTheScreen();

    server.use(get('/api/me', reply(me)));
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('sana@example.com')).toBeOnTheScreen();
  });

  it.each([
    ['the server agrees', reply({ ok: true })],
    ['the server cannot be reached', () => HttpResponse.error()],
  ])('logs out and forgets the token when %s', async (_case, resolver) => {
    answerQuestions(true);
    server.use(get('/api/me', reply(me)), post('/auth/logout', resolver));
    await openApp('/account');
    await screen.findByText('sana@example.com');

    await logOut();

    expect(await screen.findByRole('button', { name: 'Log in' })).toBeOnTheScreen();
    await waitFor(() => expect(savedItems.has(TOKEN_KEY)).toBe(false));
  });

  it('asks before logging out, and stays logged in on Cancel', async () => {
    const asked = answerQuestions(false);
    let toldServer = false;
    server.use(
      get('/api/me', reply(me)),
      post('/auth/logout', () => {
        toldServer = true;
        return HttpResponse.json({ ok: true });
      }),
    );
    await openApp('/account');
    await screen.findByText('sana@example.com');

    await logOut();

    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).toMatch(/^Log out of MarginKite\?\n/);
    expect(screen.getByText('sana@example.com')).toBeOnTheScreen();
    expect(savedItems.get(TOKEN_KEY)).toBe('tok-1');
    expect(toldServer).toBe(false);
  });
});
