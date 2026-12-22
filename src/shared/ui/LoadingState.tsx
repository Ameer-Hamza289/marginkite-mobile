import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useColors } from '@/shared/theme';

export function LoadingState({ label }: { label: string }) {
  const colors = useColors();

  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={styles.fill}>
      <ActivityIndicator size="large" color={colors.brand} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
