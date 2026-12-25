import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';
import { Chip } from '@/shared/ui';

type Props = { choices: number[]; selected: number; onSelect: (days: number) => void };

/** How many days back a page looks. */
export function DaysChips({ choices, selected, onSelect }: Props) {
  return (
    <View style={styles.chips}>
      {choices.map((days) => (
        <Chip
          key={days}
          label={`${days} days`}
          selected={days === selected}
          onPress={() => onSelect(days)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
