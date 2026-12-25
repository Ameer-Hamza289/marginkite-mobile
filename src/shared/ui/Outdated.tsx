import { StyleSheet, View } from 'react-native';

import { ApiError } from '@/shared/api';
import { momentIn } from '@/shared/format';
import { spacing } from '@/shared/theme';
import { ErrorText } from './ErrorText';
import { OfflineBanner } from './OfflineBanner';
import { Text } from './Text';

type Props = { error: Error | null; generatedAt?: string; timezone: string };

/** How current the list on screen is, and why it could not be refreshed if it could not. */
export function Outdated({ error, generatedAt, timezone }: Props) {
  const age = generatedAt ? momentIn(timezone, new Date(generatedAt), new Date()) : undefined;
  if (!error) {
    if (!age) return null;
    return (
      <Text size="label" color="textMuted" style={styles.updated}>
        {`Updated ${age}`}
      </Text>
    );
  }
  if (error instanceof ApiError && error.kind === 'network') {
    return (
      <View style={styles.problem}>
        <OfflineBanner lastUpdated={age} />
      </View>
    );
  }
  return (
    <View style={styles.problem}>
      <ErrorText message={`${error.message}${age ? ` Showing data from ${age}.` : ''}`} />
    </View>
  );
}

const styles = StyleSheet.create({
  updated: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  problem: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
});
