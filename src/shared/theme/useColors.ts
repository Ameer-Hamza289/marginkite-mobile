import { useColorScheme } from 'react-native';

import { type Colors, darkColors, lightColors } from './colors';

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? darkColors : lightColors;
}
