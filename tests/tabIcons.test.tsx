import { renderRouter, screen } from 'expo-router/testing-library';

describe('tab icons', () => {
  it('gives every tab a picture, filled for the open one', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });

    expect(screen.getByTestId('tab-icon-home', { includeHiddenElements: true })).toBeOnTheScreen();
    for (const name of ['receipt-outline', 'person-circle-outline']) {
      expect(
        screen.getByTestId(`tab-icon-${name}`, { includeHiddenElements: true }),
      ).toBeOnTheScreen();
    }
  });
});
