import { Button } from '@/shared/ui';

import { Line, Section } from '../Section';
import type { BookingDraft, Courier } from './schemas';

type Props = {
  couriers: Courier[];
  chosen: string;
  recommendation: BookingDraft['recommendation'];
  onChoose: (id: string) => void;
};

/** Which courier takes the parcel, with the server's advice. Hidden when there is only one. */
export function CourierPicker({ couriers, chosen, recommendation, onChoose }: Props) {
  if (couriers.length < 2) return null;
  const recommended = couriers.find(({ id }) => id === recommendation?.courier);

  return (
    <Section title="Courier">
      {recommendation?.reason ? (
        <Line tone="muted">
          {`${recommended ? `Recommended: ${recommended.name}. ` : ''}${recommendation.reason}`}
        </Line>
      ) : null}
      {couriers.map(({ id, name }) => (
        <Button
          key={id}
          label={id === chosen ? `✓ ${name}` : name}
          accessibilityLabel={name}
          variant="secondary"
          selected={id === chosen}
          onPress={() => onChoose(id)}
        />
      ))}
    </Section>
  );
}
