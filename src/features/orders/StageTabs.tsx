import { ScrollView, StyleSheet } from 'react-native';

import { spacing } from '@/shared/theme';
import { Button } from '@/shared/ui';

import { inStage, type Stage, stages } from './rules';
import type { OrderRow } from './schemas';

type Props = { rows: OrderRow[]; selected: Stage; onSelect: (stage: Stage) => void };

export function StageTabs({ rows, selected, onSelect }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.strip}
      contentContainerStyle={styles.tabs}
    >
      {stages.map(({ id, label }) => {
        const text = `${label}: ${rows.filter((row) => inStage(row, id)).length}`;
        return (
          <Button
            key={id}
            label={text}
            selected={id === selected}
            variant={id === selected ? 'primary' : 'secondary'}
            onPress={() => onSelect(id)}
          />
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Without this a horizontal list takes half the screen's height.
  strip: { flexGrow: 0 },
  tabs: { paddingHorizontal: spacing.lg, gap: spacing.sm },
});
