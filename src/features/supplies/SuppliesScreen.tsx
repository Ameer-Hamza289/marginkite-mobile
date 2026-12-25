import { type Href, useRouter } from 'expo-router';

import { mayOpen } from '@/features/auth';
import { type Page, StorePage } from '@/features/business';
import { money, quantity } from '@/shared/format';
import { Button, Card, DetailRow, EmptyState, FigureRow, Text } from '@/shared/ui';

import { readSupplies, type Supply } from './api';
import { isRunningOut, lastsFor } from './words';

const newSupply: Href = '/supplies/new';

function Supplies({ data, store }: Page<{ supplies: Supply[] }>) {
  const router = useRouter();
  const { supplies } = data;
  const mayChange = mayOpen(store.role, 'stockChanges');
  if (!supplies.length) {
    return (
      <EmptyState
        title="No packing supplies yet"
        message={
          mayChange
            ? 'Add your packing supplies and how many you have. Each booked parcel then takes what it uses, and you see it before you run out.'
            : 'You see the packing supplies here once an owner, admin or store manager has added it.'
        }
        action={
          mayChange ? { label: 'Add supply', onPress: () => router.push(newSupply) } : undefined
        }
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
      {mayChange ? <Button label="Add supply" onPress={() => router.push(newSupply)} /> : null}
      <Text size="label" color="textMuted">
        The count goes down when a parcel is booked, here or with the courier directly.
      </Text>
    </>
  );
}

/** What the store uses up with its parcels, and how long it lasts. */
export function SuppliesScreen() {
  return (
    <StorePage title="Packing supplies" parent="/business" read={readSupplies} area="stock">
      {(page) => <Supplies {...page} />}
    </StorePage>
  );
}
