import { router } from 'expo-router';
import { HttpResponse } from 'msw';

import { act, fireEvent, openApp, screen, waitFor } from './support/app';
import { brokenOperations, savedItems } from './support/secureStore';
import { get, me, post, reply, server } from './support/server';

const TOKEN_KEY = 'marginkite.session';

async function logInAgain(token = 'tok-2') {
  server.use(post('/auth/login', reply({ ok: true, token })));
  await fireEvent.changeText(await screen.findByLabelText('Email'), 'sana@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'long-password-1');
  await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));
}
const logOut = () => fireEvent.press(screen.getByRole('button', { name: 'Log out' }));

async function openAccount() {
  savedItems.set(TOKEN_KEY, 'tok-1');
  server.use(get('/api/me', reply(me)), post('/auth/logout', reply({ ok: true })));
  await openApp('/account');
  await screen.findByText('sana@example.com');
}

describe('session races', () => {
  it('ignores a late "session ended" from a session that is already over', async () => {
    let answerOldRequest = () => {};
    await openAccount();
    server.use(
      post('/api/stores/switch', async () => {
        await new Promise<void>((resolve) => (answerOldRequest = resolve));
        return HttpResponse.json({ error: 'Please log in again' }, { status: 401 });
      }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Second Shop' }));
    await logOut();
    await logInAgain();
    await screen.findByTestId('screen-title-home');

    answerOldRequest();
    await jest.advanceTimersByTimeAsync(1000);

    expect(screen.getByTestId('screen-title-home')).toBeOnTheScreen();
    expect(savedItems.get(TOKEN_KEY)).toBe('tok-2');
  });

  it('starts the next login on Home, with nothing of the last session behind it', async () => {
    savedItems.set(TOKEN_KEY, 'tok-1');
    const app = await openApp('/account');
    await act(() => router.push('/stats'));
    await act(() => router.push('/expenses'));
    server.use(get('/api/me', reply({ error: 'Please log in again' }, 401)));
    await act(() => router.push('/supplies'));
    server.use(get('/api/me', reply(me)));
    await waitFor(() => expect(app.getPathname()).toBe('/login'));
    expect(router.canGoBack()).toBe(false);

    await logInAgain();
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    expect(router.canGoBack()).toBe(false);
  });

  it('logs out at once, without waiting for a slow server', async () => {
    await openAccount();
    server.use(post('/auth/logout', () => new Promise<never>(() => {})));

    await logOut();

    expect(await screen.findByRole('button', { name: 'Log in' })).toBeOnTheScreen();
    await waitFor(() => expect(savedItems.has(TOKEN_KEY)).toBe(false));
  });

  it('does not call a wrong password an ended session, however often it is tried', async () => {
    server.use(post('/auth/login', reply({ error: 'Wrong email or password' }, 401)));
    await openApp();
    await fireEvent.changeText(await screen.findByLabelText('Email'), 'sana@example.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'not-the-password');
    await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));
    await screen.findByText('Wrong email or password');

    server.use(post('/auth/login', () => new Promise<never>(() => {})));
    await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));

    expect(screen.queryByText(/session ended/)).not.toBeOnTheScreen();
  });
});

describe('a phone that cannot use its secure storage', () => {
  it('still logs out when the token cannot be deleted', async () => {
    await openAccount();
    brokenOperations.add('delete');

    await logOut();

    expect(await screen.findByRole('button', { name: 'Log in' })).toBeOnTheScreen();
    await waitFor(() => expect(savedItems.get(TOKEN_KEY)).toBe(''));
  });

  it('explains that the login could not be saved and ends it on the server', async () => {
    let ended: string | null = null;
    server.use(
      post('/auth/logout', ({ request }) => {
        ended = request.headers.get('authorization');
        return HttpResponse.json({ ok: true });
      }),
    );
    brokenOperations.add('set');
    await openApp();

    await logInAgain('tok-9');

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not save your login/i);
    await waitFor(() => expect(ended).toBe('Bearer tok-9'));
  });

  it('asks for a login when the saved one cannot be read', async () => {
    savedItems.set(TOKEN_KEY, 'tok-1');
    brokenOperations.add('get');
    await openApp();

    expect(await screen.findByRole('button', { name: 'Log in' })).toBeOnTheScreen();
  });
});

describe('a store switch whose answer is lost', () => {
  it('reloads, so the screen shows the store the server really has open', async () => {
    await openAccount();
    server.use(
      get('/api/me', reply({ ...me, store: { ...me.store, id: 's2', name: 'Second Shop' } })),
      post('/api/stores/switch', () => HttpResponse.error()),
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Second Shop' }));

    expect(await screen.findByRole('button', { name: 'Second Shop, open' })).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toHaveTextContent(/Check your connection/);
  });
});
