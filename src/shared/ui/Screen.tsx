import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useColors } from '@/shared/theme';

import { Button } from './Button';

type Props = {
  title: string;
  /** Shows a way back, for a screen opened over another. */
  onBack?: () => void;
  children?: ReactNode;
};

export function Screen({ title, onBack, children }: Props) {
  const colors = useColors();

  return (
    <SafeAreaView edges={['top']} style={[styles.fill, { backgroundColor: colors.background }]}>
      {onBack ? (
        <View style={styles.back}>
          <Button label="Back" variant="secondary" onPress={onBack} />
        </View>
      ) : null}
      <Text
        accessibilityRole="header"
        testID={`screen-title-${title.toLowerCase()}`}
        style={[styles.title, { color: colors.text }]}
      >
        {title}
      </Text>
      <View style={styles.fill}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  back: { alignSelf: 'flex-start', paddingHorizontal: 16, paddingTop: 8 },
  title: { fontSize: 28, fontWeight: '700', paddingHorizontal: 16, paddingVertical: 12 },
});
