import { type ComponentRef, useCallback, useEffect, useRef } from 'react';
import { type LayoutChangeEvent, ScrollView, StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';
import { Button } from '@/shared/ui';

import { inStage, type Stage, stages } from './rules';
import type { OrderRow } from './schemas';

type Props = { rows: OrderRow[]; selected: Stage; onSelect: (stage: Stage) => void };

/** Keeps the selected tab on screen: a Home task can open one far along the strip. */
function useScrollToSelected(selected: Stage) {
  const strip = useRef<ComponentRef<typeof ScrollView>>(null);
  const positions = useRef<Partial<Record<Stage, number>>>({});

  const show = useCallback((stage: Stage) => {
    const x = positions.current[stage];
    if (x !== undefined)
      strip.current?.scrollTo({ x: Math.max(0, x - spacing.lg), animated: false });
  }, []);
  useEffect(() => show(selected), [selected, show]);

  const measure = (stage: Stage) => (event: LayoutChangeEvent) => {
    positions.current[stage] = event.nativeEvent.layout.x;
    if (stage === selected) show(stage);
  };
  return { strip, measure };
}

export function StageTabs({ rows, selected, onSelect }: Props) {
  const { strip, measure } = useScrollToSelected(selected);

  return (
    <ScrollView
      ref={strip}
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      style={styles.strip}
      contentContainerStyle={styles.tabs}
    >
      {stages.map(({ id, label }) => {
        const text = `${label}: ${rows.filter((row) => inStage(row, id)).length}`;
        return (
          <View key={id} testID={`stage-${id}`} onLayout={measure(id)}>
            <Button
              label={text}
              selected={id === selected}
              variant={id === selected ? 'primary' : 'secondary'}
              onPress={() => onSelect(id)}
            />
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Without these a horizontal list takes half the screen's height, or is cut off at a large font size.
  strip: { flexGrow: 0, flexShrink: 0 },
  tabs: { paddingHorizontal: spacing.lg, gap: spacing.sm },
});
