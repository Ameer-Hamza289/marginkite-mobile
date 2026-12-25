import { answerQuestions } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { fireEvent, openApp, screen, waitFor } from './support/app';
import { get, me, post, reply, server } from './support/server';

async function logIn() {
  server.use(post('/auth/login', reply({ ok: true, token: 'tok-1' })));
  await fireEvent.changeText(await screen.findByLabelText('Email'), 'sana@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'long-password-1');
  await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));
}

beforeEach(() => server.use(get('/api/me', reply(me))));

describe('a link opened while logged out', () => {
  it('asks for a login first, then opens the linked page', async () => {
    const router = await openApp('/shipping/track');

    await logIn();

    expect(await screen.findByTestId('screen-title-track a parcel')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/shipping/track');
  });

  it('opens Home when the app was opened without a link', async () => {
    const router = await openApp('/');

    await logIn();

    expect(await screen.findByTestId('screen-title-home')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/');
  });

  it('opens Home, not the last page, for the next login after logging out', async () => {
    savedItems.set('marginkite.session', 'tok-0');
    server.use(post('/auth/logout', reply({ ok: true })));
    const router = await openApp('/account');
    answerQuestions(true);
    await fireEvent.press(await screen.findByRole('button', { name: 'Log out' }));

    await logIn();

    await waitFor(() => expect(router.getPathname()).toBe('/'));
    expect(await screen.findByTestId('screen-title-home')).toBeOnTheScreen();
  });
});

describe('a link opened with a saved login', () => {
  it('opens the linked page once, with nothing pushed over it', async () => {
    savedItems.set('marginkite.session', 'tok-0');
    const router = await openApp('/shipping/track');

    expect(await screen.findByTestId('screen-title-track a parcel')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('back'));

    await waitFor(() => expect(router.getPathname()).not.toBe('/shipping/track'));
  });
});
