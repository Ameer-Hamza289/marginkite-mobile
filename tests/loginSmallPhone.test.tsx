import { Dimensions } from 'react-native';

import { openApp, screen } from './support/app';

const HEADLINE = 'Run your store from your pocket';

function onAPhone(size: { height: number; fontScale: number }) {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 360, scale: 2, ...size });
}

describe('the headline above the login form', () => {
  afterEach(() => jest.restoreAllMocks());

  it('shows on a phone with room for it', async () => {
    onAPhone({ height: 800, fontScale: 1 });
    await openApp('/login');

    expect(await screen.findByText(HEADLINE)).toBeOnTheScreen();
  });

  it.each([
    ['a short phone', { height: 640, fontScale: 1 }],
    ['large text', { height: 800, fontScale: 1.5 }],
  ])('makes way for the log-in button with %s', async (_, size) => {
    onAPhone(size);
    await openApp('/login');

    expect(await screen.findByTestId('log-in')).toBeOnTheScreen();
    expect(screen.queryByText(HEADLINE)).toBeNull();
  });
});
