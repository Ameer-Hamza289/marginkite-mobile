import { type Href, useRouter } from 'expo-router';

import { type Page, StorePage } from '@/features/business';
import { money, quantity } from '@/shared/format';
import { Button, Card, DetailRow, EmptyState, FigureRow, Text } from '@/shared/ui';

import { readSupplies, type Supply } from './api';
import { isRunningOut, lastsFor } from './words';

const newSupply: Href = '/supplies/new';

function Supplies({ data, store }: Page<{ supplies: Supply[] }>) {
  const router = useRouter();
  const { supplies } = data;
  if (!supplies.length) {
    return (
      <EmptyState
        title="No packing supplies yet"
        message="Add your packing supplies and how many you have. Each booked parcel then takes what it uses, and you see it before you run out."
        action={{ label: 'Add supply', onPress: () => router.push(newSupply) }}
      />
    );
  }
  const worth = supplies.reduce((total, { value }) => total + value, 0);
  return (
    <>
      <Card title="In stock" icon="cube-outline">
        {supplies.map((supply) => (
          <DetailRow
            key={supply.id}
            title={supply.name}
            details={lastsFor(supply)}
            value={quantity(supply.onHand)}
            note={isRunningOut(supply) ? 'Running low' : undefined}
            tone={isRunningOut(supply) ? 'danger' : undefined}
            onPress={() => router.push({ pathname: '/supplies/[id]', params: { id: supply.id } })}
          />
        ))}
        {worth > 0 ? <FigureRow label="Worth" value={money(worth, store.currency)} /> : null}
      </Card>
      <Button label="Add supply" onPress={() => router.push(newSupply)} />
      <Text size="label" color="textMuted">
        The count goes down when a parcel is booked, here or with the courier directly.
      </Text>
    </>
  );
}

/** What the store uses up with its parcels, and how long it lasts. */
export function SuppliesScreen() {
  return (
    <StorePage title="Packing supplies" parent="/business" read={readSupplies}>
      {(page) => <Supplies {...page} />}
    </StorePage>
  );
}
