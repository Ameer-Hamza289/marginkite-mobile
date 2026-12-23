import * as ReactNative from 'react-native';

import { darkColors, lightColors } from '@/shared/theme/colors';

import { openApp, screen } from './support/app';
import { secureStoreMock } from './support/secureStore';

describe('starting', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)('keeps the colour of the opening picture in %s', async (scheme, colors) => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue(scheme);
    // The saved login never comes.
    jest.spyOn(secureStoreMock, 'getItemAsync').mockReturnValue(new Promise(() => {}));

    await openApp();

    expect(screen.getByLabelText('Starting MarginKite')).toBeOnTheScreen();
    expect(screen.getByTestId('starting')).toHaveStyle({ backgroundColor: colors.background });
  });
});
