import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';
import { Button } from '@/shared/ui';

import { Line, Section } from '../Section';
import { outcomeTitles, useLastOutcome } from './useOutcome';

/** Says what became of the last change, above the order it was made to. */
export function OutcomeNotice({ storeId, id }: { storeId: string; id: string }) {
  const { outcome, dismiss } = useLastOutcome(storeId, id);
  if (!outcome) return null;

  return (
    <View style={styles.notice}>
      <Section title={outcomeTitles[outcome.result]}>
        <Line tone={outcome.result === 'done' ? undefined : 'warning'}>{outcome.text}</Line>
        <Button label="Dismiss" variant="secondary" onPress={dismiss} />
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
});
