import { StyleSheet } from 'react-native';

import { Text } from './Text';

export function CardTitle({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" strong style={styles.title}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({ title: { flexShrink: 1 } });
