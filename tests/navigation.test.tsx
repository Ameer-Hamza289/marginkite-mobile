import { savedItems } from './support/secureStore';
import { fireEvent, openApp, screen } from './support/app';
import { get, me, quietBusiness, reply, server } from './support/server';

describe('tabs', () => {
  beforeEach(() => {
    savedItems.set('marginkite.session', 'tok-1');
    server.use(...quietBusiness, get('/api/me', reply(me)));
  });

  it.each([
    ['tab-orders', 'orders', '/orders'],
    ['tab-business', 'business', '/business'],
    ['tab-account', 'account', '/account'],
  ])('opens the screen of %s', async (testId, title, path) => {
    const router = await openApp();

    await fireEvent.press(await screen.findByTestId(testId));

    expect(screen.getByTestId(`screen-title-${title}`)).toBeOnTheScreen();
    expect(router.getPathname()).toBe(path);
  });
});
