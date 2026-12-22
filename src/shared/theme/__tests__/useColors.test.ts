import { renderHook } from '@testing-library/react-native';
import * as ReactNative from 'react-native';

import { darkColors, lightColors, useColors } from '@/shared/theme';

describe('useColors', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['light', lightColors],
    ['dark', darkColors],
    [null, lightColors],
  ] as const)('follows the phone when it is set to %s', async (scheme, expected) => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue(scheme);

    const { result } = await renderHook(() => useColors());

    expect(result.current).toBe(expected);
  });
});
