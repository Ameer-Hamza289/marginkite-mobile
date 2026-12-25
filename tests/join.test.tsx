import { HttpResponse } from 'msw';

import { fireEvent, openApp, screen, waitFor } from './support/app';
import { press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { answerDashboard, get, me, post, reply, server } from './support/server';

const link = 'Join Pearl House on MarginKite: https://marginkite.example/login?invite=tok_1';
type Sent = { path: string; body: unknown; token: string | null };

/** The server's side of an invite. `failing` answers one of the changes otherwise. */
function serve(failing: Record<string, () => Response> = {}) {
  const sent: Sent[] = [];
  const answers: Record<string, () => Response> = {
    '/auth/signup': () => HttpResponse.json({ ok: true }),
    '/auth/login': () => HttpResponse.json({ ok: true, token: 'tok-new' }),
    '/api/invites/accept': () => HttpResponse.json({ store: 'Pearl House' }),
    '/auth/logout': () => HttpResponse.json({ ok: true }),
    ...failing,
  };
  server.use(
    get('/auth/invite', ({ request }) =>
      new URL(request.url).searchParams.get('token') === 'tok_1'
        ? HttpResponse.json({ store: 'Pearl House', role: 'support' })
        : HttpResponse.json({ error: 'This invite link is invalid.' }, { status: 400 }),
    ),
    get('/api/me', reply(me)),
    get('/api/dashboard', answerDashboard()),
    ...Object.entries(answers).map(([path, answer]) =>
      post(path, async ({ request }) => {
        const token = request.headers.get('Authorization');
        sent.push({ path, body: await request.json(), token });
        return answer();
      }),
    ),
  );
  return sent;
}
const type = async (label: string, text: string) =>
  fireEvent.changeText(await screen.findByLabelText(label), text);

async function openLink(pasted = link) {
  await type('Paste the link', pasted);
  await press('Continue');
}
async function fillIn({ isNew }: { isNew: boolean }) {
  if (isNew) await type('Your name', ' Bilal Raza ');
  else await press('I have an account already');
  await type('Email', ' bilal@example.com ');
  await type('Password', 'ten-letters');
}
const paths = (sent: Sent[]) => sent.map(({ path }) => path);
const down = () => HttpResponse.json({ error: 'Something broke' }, { status: 500 });

describe('someone who is not logged in', () => {
  async function start(failing?: Record<string, () => Response>) {
    const sent = serve(failing);
    const app = await openApp('/login');
    await press('I have an invite link');
    await openLink();
    expect(await screen.findByLabelText('Pearl House, Customer support')).toBeOnTheScreen();
    return { sent, app };
  }

  it('makes an account, and is in the store at once', async () => {
    const { sent, app } = await start();
    await fillIn({ isNew: true });
    await press('Make account and join');
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    const account = { email: 'bilal@example.com', password: 'ten-letters' };
    expect(sent).toEqual([
      {
        path: '/auth/signup',
        body: { ...account, name: 'Bilal Raza', invite: 'tok_1' },
        token: null,
      },
      { path: '/auth/login', body: account, token: null },
    ]);
    expect(savedItems.get('marginkite.session')).toBe('tok-new');
  });

  it('joins with the account they have', async () => {
    const { sent, app } = await start();
    await fillIn({ isNew: false });
    await press('Log in and join');
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    expect(paths(sent)).toEqual(['/auth/login', '/api/invites/accept']);
    expect(sent[1]).toMatchObject({ body: { token: 'tok_1' }, token: 'Bearer tok-new' });
  });

  it('is told what is missing before anything is sent', async () => {
    const { sent } = await start();
    await press('Make account and join');
    expect(await screen.findByText('Enter your name')).toBeOnTheScreen();
    expect(screen.getByText('Enter a password')).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  it('keeps what they typed when the server refuses it', async () => {
    const error = 'An account with this email already exists. Log in instead.';
    await start({ '/auth/signup': () => HttpResponse.json({ error }, { status: 400 }) });
    await fillIn({ isNew: true });
    await press('Make account and join');
    expect(await screen.findByText(error)).toBeOnTheScreen();
    await press('I have an account already');
    expect(screen.queryByText(error)).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Email')).toHaveProp('value', ' bilal@example.com ');
  });

  it('is told to log in first when the account may have been made', async () => {
    await start({ '/auth/signup': down });
    await fillIn({ isNew: true });
    await press('Make account and join');
    expect(await screen.findByText(/Your account may be there all the same/)).toBeOnTheScreen();
  });

  it('is led to the login once the account is made but cannot be opened', async () => {
    const { app } = await start({ '/auth/login': down });
    await fillIn({ isNew: true });
    await press('Make account and join');
    expect(await screen.findByText(/Your account is ready/)).toBeOnTheScreen();
    await press('Log in');
    await waitFor(() => expect(app.getPathname()).toBe('/login'));
  });

  it.each([
    [
      'a used link',
      () => HttpResponse.json({ error: 'Already used' }, { status: 400 }),
      /^Already used$/,
    ],
    ['no clear answer', down, /You may have joined all the same/],
  ])('stays logged out after %s', async (_what, answer, said) => {
    const { sent } = await start({ '/api/invites/accept': answer });
    await fillIn({ isNew: false });
    await press('Log in and join');
    expect(await screen.findByText(said)).toBeOnTheScreen();
    // The login that nobody will use is ended on the server too.
    await waitFor(() => expect(paths(sent)).toContain('/auth/logout'));
    expect(savedItems.get('marginkite.session')).toBeUndefined();
  });

  it.each([
    ['https://marginkite.example/login', /This is not an invite link/],
    ['https://marginkite.example/login?invite=old', /This invite link is invalid/],
  ])('hears what is wrong with %s', async (pasted, said) => {
    serve();
    await openApp('/join');
    await openLink(pasted);
    expect(await screen.findByText(said)).toBeOnTheScreen();
  });
});

describe('someone who is logged in', () => {
  async function start(failing?: Record<string, () => Response>) {
    savedItems.set('marginkite.session', 'tok-1');
    const sent = serve(failing);
    const app = await openApp('/account');
    await press('Join another store');
    await openLink();
    expect(await screen.findByText(`You join as ${me.user.email}.`)).toBeOnTheScreen();
    return { sent, app };
  }

  it('joins with one press, and sees the store that is open now', async () => {
    const { sent, app } = await start();
    let reads = 0;
    server.use(
      get('/api/me', () => {
        reads += 1;
        return HttpResponse.json(me);
      }),
    );
    await press('Join');
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    expect(sent).toEqual([
      { path: '/api/invites/accept', body: { token: 'tok_1' }, token: 'Bearer tok-1' },
    ]);
    expect(reads).toBeGreaterThan(0);
  });

  it('is told where to look when it is not clear whether they joined', async () => {
    const { app } = await start({ '/api/invites/accept': down });
    await press('Join');
    expect(await screen.findByText(/Look at your stores under Account/)).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/join');
  });
});
