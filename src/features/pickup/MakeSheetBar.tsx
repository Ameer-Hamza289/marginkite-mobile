import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';
import { BottomBar, Button, Text } from '@/shared/ui';

import { countOf } from './countOf';

// The server leaves out what comes after these, without saying so.
const MOST_PARCELS = 200;

type Props = { count: number; making: boolean; disabled: boolean; onMake: () => void };

export function MakeSheetBar({ count, making, disabled, onMake }: Props) {
  const isTooMany = count > MOST_PARCELS;
  return (
    <BottomBar>
      <View style={styles.bar}>
        {isTooMany ? (
          <Text>{`A load sheet takes ${MOST_PARCELS} parcels. Leave some out for a second one.`}</Text>
        ) : null}
        <Button
          label={count ? `Make load sheet for ${countOf(count)}` : 'Tick a parcel first'}
          disabled={disabled || !count || isTooMany}
          loading={making}
          onPress={onMake}
        />
      </View>
    </BottomBar>
  );
}

const styles = StyleSheet.create({ bar: { gap: spacing.sm } });
