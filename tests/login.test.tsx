import { HttpResponse } from 'msw';

import { savedItems } from './support/secureStore';
import { fireEvent, openApp, screen, waitFor } from './support/app';
import { get, post, reply, server } from './support/server';

const TOKEN_KEY = 'marginkite.session';

async function typeCredentials(email = 'sana@example.com', password = 'long-password-1') {
  await fireEvent.changeText(await screen.findByLabelText('Email'), email);
  await fireEvent.changeText(screen.getByLabelText('Password'), password);
}
const pressLogIn = () => fireEvent.press(screen.getByRole('button', { name: 'Log in' }));

describe('logging in', () => {
  it('opens on the login screen when nobody is signed in', async () => {
    await openApp();

    expect(await screen.findByRole('button', { name: 'Log in' })).toBeOnTheScreen();
    expect(screen.queryByTestId('tab-orders')).not.toBeOnTheScreen();
  });

  it('asks for a token, keeps it in encrypted storage and opens Home', async () => {
    let client: string | null = null;
    server.use(
      post('/auth/login', ({ request }) => {
        client = request.headers.get('x-mk-client');
        return HttpResponse.json({ ok: true, token: 'tok-1' });
      }),
    );
    await openApp();

    await typeCredentials();
    await pressLogIn();

    expect(await screen.findByTestId('screen-title-home')).toBeOnTheScreen();
    expect(savedItems.get(TOKEN_KEY)).toBe('tok-1');
    expect(client).toBe('mobile');
  });

  it.each([
    [
      'a wrong password',
      reply({ error: 'Wrong email or password' }, 401),
      /Wrong email or password/,
    ],
    ['too many attempts', reply({ error: 'Too many attempts.' }, 429), /Too many attempts/],
    ['no connection', () => HttpResponse.error(), /Check your connection/],
    ['a server problem', () => new HttpResponse('oops', { status: 502 }), /had a problem/],
    ['a reply with no token', reply({ ok: true }), /does not understand/],
  ])('stays on the login screen and explains %s', async (_case, resolver, message) => {
    server.use(post('/auth/login', resolver));
    await openApp();

    await typeCredentials();
    await pressLogIn();

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(savedItems.has(TOKEN_KEY)).toBe(false);
  });

  it('does not call the server with an empty form', async () => {
    await openApp();

    await typeCredentials('', '');
    await pressLogIn();

    expect(screen.getByRole('alert')).toHaveTextContent(/Enter your email and password/);
  });

  it('sends one request however often the button is pressed', async () => {
    let calls = 0;
    server.use(
      post('/auth/login', () => {
        calls += 1;
        return new Promise<never>(() => {});
      }),
    );
    await openApp();

    await typeCredentials();
    await pressLogIn();
    await pressLogIn();

    await waitFor(() => expect(screen.getByRole('button', { name: 'Log in' })).toBeBusy());
    expect(calls).toBe(1);
  });
});

describe('a saved session', () => {
  beforeEach(() => savedItems.set(TOKEN_KEY, 'tok-1'));

  it('opens Home without asking again', async () => {
    await openApp();

    expect(await screen.findByTestId('screen-title-home')).toBeOnTheScreen();
  });

  it('that the server no longer accepts returns to login and is forgotten', async () => {
    server.use(get('/api/me', reply({ error: 'Please log in again' }, 401)));
    await openApp('/account');

    expect(await screen.findByRole('alert')).toHaveTextContent(/session ended/);
    expect(screen.getByRole('button', { name: 'Log in' })).toBeOnTheScreen();
    expect(savedItems.has(TOKEN_KEY)).toBe(false);
  });
});
