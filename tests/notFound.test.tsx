import { savedItems } from './support/secureStore';
import { fireEvent, openApp, screen } from './support/app';
import { get, me, reply, server } from './support/server';

describe('a page that does not exist', () => {
  beforeEach(() => {
    savedItems.set('marginkite.session', 'tok-1');
    server.use(get('/api/me', reply(me)));
  });

  it('says so in plain words and offers the way back to Home', async () => {
    const router = await openApp('/no-such-page');

    expect(await screen.findByText('This page is not in MarginKite')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Go to Home' }));

    expect(await screen.findByTestId('screen-title-home')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/');
  });
});
