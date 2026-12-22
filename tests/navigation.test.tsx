import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

describe('tabs', () => {
  it('opens on Home', async () => {
    await renderRouter('./src/app');

    expect(screen.getByRole('header', { name: 'Home' })).toBeOnTheScreen();
  });

  it.each([
    ['tab-orders', 'Orders', '/orders'],
    ['tab-account', 'Account', '/account'],
  ])('opens the screen of %s', async (testId, title, path) => {
    const router = await renderRouter('./src/app');

    await fireEvent.press(screen.getByTestId(testId));

    expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
    expect(router.getPathname()).toBe(path);
  });
});
