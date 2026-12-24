import { Button, Card, Text, TextField } from '@/shared/ui';

import type { CardProps } from './newOrder';
import { OfferRow } from './OfferRow';
import type { CourierCity } from './useCourierCity';

type Props = CardProps & {
  city: CourierCity;
  onPickCity: (city: string) => void;
};

/** Typed freely, or picked from what the courier delivers to. */
function City({ fields, problems, onChange, city, onPickCity }: Props) {
  return (
    <>
      <TextField
        testID="new-order-city"
        label="City"
        value={fields.city}
        onChangeText={(typed) => onChange({ city: typed })}
        error={city.error ?? problems.city}
        maxLength={60}
        autoCorrect={false}
      />
      {city.error ? (
        <Button label="Look for the city again" variant="quiet" onPress={city.searchAgain} />
      ) : null}
      {city.found ? (
        <Text size="label" color="textMuted">
          {city.found}
        </Text>
      ) : null}
      {city.offered.map((name) => (
        <OfferRow
          icon="location-outline"
          key={name}
          label={name}
          accessibilityLabel={`Pick ${name}`}
          onPress={() => onPickCity(name)}
        />
      ))}
    </>
  );
}

/** Who the order is for and where it goes. */
export function CustomerCard(props: Props) {
  const { fields, problems, onChange } = props;
  return (
    <Card title="Customer" icon="person-outline">
      <TextField
        testID="new-order-name"
        label="Name"
        value={fields.name}
        onChangeText={(name) => onChange({ name })}
        error={problems.name}
        maxLength={80}
        autoCapitalize="words"
      />
      <TextField
        testID="new-order-phone"
        label="Phone"
        keyboardType="phone-pad"
        value={fields.phone}
        onChangeText={(phone) => onChange({ phone })}
        error={problems.phone}
        maxLength={30}
      />
      <TextField
        testID="new-order-address"
        label="House, street, area"
        multiline
        value={fields.address}
        onChangeText={(address) => onChange({ address })}
        error={problems.address}
        maxLength={200}
      />
      <City {...props} />
      <TextField
        label="Email (optional)"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        value={fields.email}
        onChangeText={(email) => onChange({ email })}
        error={problems.email}
        maxLength={120}
      />
    </Card>
  );
}
