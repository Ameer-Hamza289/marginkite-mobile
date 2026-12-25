import { openApp, screen } from './support/app';
import { savedItems } from './support/secureStore';
import { get, me, reply, server } from './support/server';

const hidden = { includeHiddenElements: true };

describe('tab icons', () => {
  it('gives every tab a picture, filled for the open one', async () => {
    savedItems.set('marginkite.session', 'tok-1');
    server.use(get('/api/me', reply(me)));

    await openApp('/');

    for (const name of ['home', 'receipt-outline', 'briefcase-outline', 'person-circle-outline']) {
      expect(await screen.findByTestId(`tab-icon-${name}`, hidden)).toBeOnTheScreen();
    }
  });
});
