import { type ComponentProps, useState } from 'react';
import { RefreshControl } from 'react-native';

import { useColors } from '@/shared/theme';

type Props = Omit<
  ComponentProps<typeof RefreshControl>,
  'tintColor' | 'colors' | 'progressBackgroundColor'
> & { onRefresh: () => void };

/**
 * Reads a page again when it is pulled down. The spinner is only for a pull: what is read again by itself
 * needs none, and on Android the app crashes when a spinner starts on a page that is closing.
 */
export function PullToRefresh({ refreshing, onRefresh, ...rest }: Props) {
  const colors = useColors();
  const [isPulled, setPulled] = useState(false);
  const [wasRefreshing, setWasRefreshing] = useState(refreshing);
  if (refreshing !== wasRefreshing) {
    setWasRefreshing(refreshing);
    if (!refreshing) setPulled(false);
  }

  const pull = () => {
    setPulled(true);
    onRefresh();
  };
  // The scrolling view hands over its own props, such as its content.
  return (
    <RefreshControl
      {...rest}
      refreshing={isPulled && refreshing}
      onRefresh={pull}
      // The tint is for iPhones only; Android draws its own disc otherwise.
      tintColor={colors.brand}
      colors={[colors.brand]}
      progressBackgroundColor={colors.surface}
    />
  );
}
