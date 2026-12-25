import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { Me } from '@/features/auth';
import { type Page, StoreCards } from '@/features/business';
import { quantity } from '@/shared/format';
import { spacing } from '@/shared/theme';
import { Button, Card, DetailRow, Stat, StoreLine, Text } from '@/shared/ui';

import { readStock, type Stock, type StockedProduct } from './api';
import { StockRow } from './StockRow';
import { bestSellers, lasts, leftOf, toRestock } from './words';

const MOST_SHOWN = 8;

function Summary({ summary, days }: Stock) {
  const { out, low, suppliesLow, sold30, units, products } = summary;
  return (
    <Card tone="ink" title="Stock now">
      <View style={styles.figures}>
        <Stat label="Out of stock" value={quantity(out)} />
        <Stat label="Running low" value={quantity(low)} />
        <Stat label="Supplies running low" value={quantity(suppliesLow)} />
        <Stat label={`Sold in ${days} days`} value={quantity(sold30)} />
      </View>
      <Text size="label" color="textMuted">
        {`${quantity(units)} pieces of ${quantity(products)} products on sale. Low is 3 or fewer, or about a week left.`}
      </Text>
    </Card>
  );
}

function Restock({ products, days }: { products: StockedProduct[]; days: number }) {
  const router = useRouter();
  const all = toRestock(products);
  return (
    <Card title="Restock soon" icon="alert-circle-outline">
      {all.length ? null : <Text color="textMuted">Nothing is running low.</Text>}
      {all.slice(0, MOST_SHOWN).map((product) => (
        <StockRow key={product.id} product={product} days={days} />
      ))}
      <Button
        label={all.length > MOST_SHOWN ? `All stock, ${all.length} to restock` : 'All stock'}
        variant="quiet"
        onPress={() => router.push('/stock')}
      />
    </Card>
  );
}

function Supplies({ supplies }: Stock) {
  const router = useRouter();
  if (!supplies.length) return null;
  return (
    <Card title="Packing supplies" icon="cube-outline">
      {supplies.map(({ id, name, onHand, daysLeft, low }) => (
        <DetailRow
          key={id}
          title={name}
          details={lasts({ tracked: true, inStock: onHand, daysLeft })}
          value={onHand ? `${quantity(onHand)} left` : 'Out of stock'}
          note={low ? 'Running low' : undefined}
          tone={low ? 'danger' : undefined}
          onPress={() => router.push({ pathname: '/supplies/[id]', params: { id } })}
        />
      ))}
    </Card>
  );
}

function BestSellers({ products, days }: Stock) {
  const best = bestSellers(products).slice(0, MOST_SHOWN);
  if (!best.length) return null;
  return (
    <Card title="Best sellers" icon="trending-up-outline">
      {best.map((product) => (
        <DetailRow
          key={product.id}
          title={product.title}
          details={leftOf(product)}
          value={`${quantity(product.sold30)} sold`}
        />
      ))}
      <Text size="label" color="textMuted">{`In the last ${days} days.`}</Text>
    </Card>
  );
}

const Desk = ({ data }: Page<Stock>) => (
  <>
    <Summary {...data} />
    <Restock {...data} />
    <Supplies {...data} />
    <BestSellers {...data} />
  </>
);

type Props = { store: NonNullable<Me['store']>; reloadStore: () => unknown };

/** The Home of an inventory manager: what is out, what runs low and what sells. */
export function StockDesk(props: Props) {
  return (
    // Above the cards, so that it is there during the long first read too.
    <StoreCards title="Stock" read={readStock} above={<StoreLine store={props.store} />} {...props}>
      {(page) => <Desk {...page} />}
    </StoreCards>
  );
}

const styles = StyleSheet.create({
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
});
