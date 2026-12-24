import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';

import { type Colors, darkColors, inkColors, lightColors } from './colors';

const OnInk = createContext(false);

/** Gives everything inside it the colours that are readable on the deep green of the logo. */
export const InkProvider = OnInk.Provider;

export function useColors(): Colors {
  const onInk = useContext(OnInk);
  const scheme = useColorScheme();
  if (onInk) return inkColors;
  return scheme === 'dark' ? darkColors : lightColors;
}
