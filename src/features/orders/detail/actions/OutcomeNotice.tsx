import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';
import { useAnnounce } from '@/shared/ui';

import { Line, Section } from '../Section';
import type { Outcome } from './outcome';
import { useLastOutcome } from './useOrderChange';

const titles: Record<Outcome['result'], string> = {
  done: 'Done',
  check: 'Check this order',
  'not-done': 'Not done',
};

/** Says what became of the last change, above the order it was made to. */
export function OutcomeNotice({ storeId, id }: { storeId: string; id: string }) {
  const outcome = useLastOutcome(storeId, id);
  useAnnounce(outcome ? `${titles[outcome.result]}. ${outcome.text}` : undefined);
  if (!outcome) return null;

  return (
    <View style={styles.notice}>
      <Section title={titles[outcome.result]}>
        <Line tone={outcome.result === 'done' ? undefined : 'warning'}>{outcome.text}</Line>
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
});
