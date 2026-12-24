import { Card, ChoiceList, SwitchRow, Text, TextField } from '@/shared/ui';

import type { Courier } from '../detail/booking/schemas';
import type { CardProps } from './newOrder';

type Props = CardProps & {
  couriers: Courier[];
  /** The one that would take the parcel. */
  courier?: Courier;
};

function Booking({ fields, onChange, couriers, courier }: Props) {
  if (!courier) {
    return (
      <Text color="textMuted">
        No courier to book with here, so the order waits under Ready to book.
      </Text>
    );
  }
  return (
    <>
      <SwitchRow
        label={`Book with ${courier.name} now`}
        value={fields.book}
        onChange={(book) => onChange({ book })}
      />
      {fields.book && couriers.length > 1 ? (
        <ChoiceList
          choices={couriers}
          chosen={courier.id}
          onChoose={(id) => onChange({ courier: id })}
        />
      ) : null}
    </>
  );
}

/** What happens once the order exists. */
export function FinishCard(props: Props) {
  const { fields, onChange } = props;
  return (
    <Card title="Parcel and note" icon="cube-outline">
      <Booking {...props} />
      {fields.email.trim() ? (
        <SwitchRow
          label="Email the customer Shopify's order confirmation"
          value={fields.emailCustomer}
          onChange={(emailCustomer) => onChange({ emailCustomer })}
        />
      ) : null}
      <TextField
        label="Note (optional)"
        multiline
        value={fields.note}
        onChangeText={(note) => onChange({ note })}
        maxLength={500}
      />
    </Card>
  );
}
