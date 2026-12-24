import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { money, percent, signedMoney } from '@/shared/format';
import { spacing } from '@/shared/theme';
import { Card, Chip, DetailRow, FigureRow, ShortList, Text } from '@/shared/ui';

import type { Result, ShippingReport } from './api';
import { daysText, parcelsText, resultLine } from './words';

type Props = {
  scorecard: ShippingReport['scorecard'];
  currency: string;
  nameOf: (courier: string) => string;
};

/** The figures of a courier that are known, by name. */
function figuresOf(result: Result, currency: string): [string, string][] {
  const { deliveryRate, returnRate, avgFee, daysToDeliver, daysToPay, profitPerOrder } = result;
  const known = <T,>(value: T | null, text: (value: T) => string) =>
    value === null ? 'Not known yet' : text(value);
  return [
    ['Delivered', known(deliveryRate, percent)],
    ['Returned', known(returnRate, percent)],
    ['Average fee', known(avgFee, (fee) => money(fee, currency))],
    ['Time to deliver', known(daysToDeliver, daysText)],
    ['Time to pay you', known(daysToPay, daysText)],
    ['An order earns, before ads', known(profitPerOrder, (each) => signedMoney(each, currency))],
  ];
}

/** Each courier on its own card, so that they can be held against each other. */
export function CourierCards({ scorecard, currency, nameOf }: Props) {
  return scorecard.couriers.map((result) => (
    <Card key={result.courier} title={nameOf(result.courier)} icon="car-outline">
      <Text size="label" color="textMuted">
        {[
          parcelsText(result.parcels),
          result.onTheWay ? `${result.onTheWay} on the way` : null,
          result.enough ? null : 'too few finished to judge',
        ]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      {figuresOf(result, currency).map(([label, value]) => (
        <FigureRow key={label} label={label} value={value} />
      ))}
    </Card>
  ));
}

const SHOWN_AT_FIRST = 8;

/** Where parcels go, and where they come back from. */
export function Places({ scorecard, currency, nameOf }: Props) {
  const [byProvince, setByProvince] = useState(false);
  const { cities, regions, couriers } = scorecard;
  if (!cities.length) return null;
  const places = byProvince
    ? regions.map(({ region, ...result }) => ({ place: region, result }))
    : cities.map(({ city, ...result }) => ({ place: city, result }));

  return (
    <Card title="Where parcels go" icon="location-outline">
      <View style={styles.chips}>
        <Chip label="Cities" selected={!byProvince} onPress={() => setByProvince(false)} />
        <Chip label="Provinces" selected={byProvince} onPress={() => setByProvince(true)} />
      </View>
      <Text size="label" color="textMuted">
        What an order earns there on average, before ads.
      </Text>
      <ShortList key={String(byProvince)} items={places} first={SHOWN_AT_FIRST}>
        {({ place, result }) => (
          <DetailRow
            key={`${result.courier}:${place}`}
            title={place}
            {...resultLine(
              result,
              currency,
              couriers.length > 1 ? nameOf(result.courier) : undefined,
            )}
          />
        )}
      </ShortList>
    </Card>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
