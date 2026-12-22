import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useColors } from '@/shared/theme';

type Props = {
  title: string;
  children?: ReactNode;
};

export function Screen({ title, children }: Props) {
  const colors = useColors();

  return (
    <SafeAreaView edges={['top']} style={[styles.fill, { backgroundColor: colors.background }]}>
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
  title: { fontSize: 28, fontWeight: '700', paddingHorizontal: 16, paddingVertical: 12 },
});
