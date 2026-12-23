import { renderHook } from '@testing-library/react-native';
import { createElement, type ReactNode } from 'react';
import * as ReactNative from 'react-native';

import { darkColors, InkProvider, inkColors, lightColors, useColors } from '@/shared/theme';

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

  it.each(['light', 'dark'] as const)('stays readable on ink when it is %s', async (scheme) => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue(scheme);
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(InkProvider, { value: true }, children);

    const { result } = await renderHook(() => useColors(), { wrapper });

    expect(result.current).toBe(inkColors);
  });
});
