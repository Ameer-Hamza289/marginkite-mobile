import { Button } from '@/shared/ui';

import { Line, Section } from '../Section';
import type { Outcome } from './outcome';
import { outcomeTitles } from './useOutcome';

/** Says what became of the last change, above the order it was made to. */
export function OutcomeNotice({ outcome, onDismiss }: { outcome: Outcome; onDismiss: () => void }) {
  return (
    <Section
      title={outcomeTitles[outcome.result]}
      tone={outcome.result === 'done' ? 'success' : 'danger'}
    >
      <Line>{outcome.text}</Line>
      <Button label="Dismiss" variant="quiet" onPress={onDismiss} />
    </Section>
  );
}
