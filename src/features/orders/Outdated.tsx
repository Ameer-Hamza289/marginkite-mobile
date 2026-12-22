import { StyleSheet, Text } from 'react-native';

import { ApiError } from '@/shared/api';
import { momentIn } from '@/shared/format';
import { fontSize, spacing, useColors } from '@/shared/theme';
import { ErrorText, OfflineBanner } from '@/shared/ui';

type Props = { error: Error | null; generatedAt?: string; timezone: string };

/** How current the list on screen is, and why it could not be refreshed if it could not. */
export function Outdated({ error, generatedAt, timezone }: Props) {
  const colors = useColors();
  const age = generatedAt ? momentIn(timezone, new Date(generatedAt), new Date()) : undefined;
  if (!error) {
    if (!age) return null;
    return <Text style={[styles.updated, { color: colors.textMuted }]}>{`Updated ${age}`}</Text>;
  }
  if (error instanceof ApiError && error.kind === 'network') {
    return <OfflineBanner lastUpdated={age} />;
  }
  return <ErrorText message={`${error.message}${age ? ` Showing data from ${age}.` : ''}`} />;
}

const styles = StyleSheet.create({
  updated: { fontSize: fontSize.label, paddingHorizontal: spacing.lg },
});
