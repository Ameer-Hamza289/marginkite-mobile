import { StyleSheet, Text } from 'react-native';

import { fontSize, useColors } from '@/shared/theme';

import { useAnnounce } from './useAnnounce';

/** A line saying what went wrong, shown and read out. Renders nothing when nothing did. */
export function ErrorText({ message }: { message?: string }) {
  const colors = useColors();
  useAnnounce(message);
  if (!message) return null;

  return (
    <Text accessibilityRole="alert" style={[styles.message, { color: colors.danger }]}>
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({ message: { fontSize: fontSize.body } });
