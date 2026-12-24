import { Image } from 'react-native';

import mark from '../../../assets/splash-dark.png';

/** The MarginKite mark as it looks on ink. Always beside the name, so a screen reader skips it. */
export function Logo({ size }: { size: number }) {
  return <Image source={mark} accessible={false} style={{ width: size, height: size }} />;
}
