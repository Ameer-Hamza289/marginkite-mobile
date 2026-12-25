import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { type Page, StoreFrame, StoreScroll } from '@/features/business';
import { BottomBar, Button, EmptyState, ErrorText, Text } from '@/shared/ui';

import { type Costing, type CostRow, readCosting } from './api';
import { CostAmounts, Kind, ShopifyPrice } from './CostFields';
import { CostSum } from './CostSum';
import { costsOf, hasPurchase, isUsableSku, newPriceOf } from './fields';
import { useCostForm } from './useCostForm';
import { nameOf } from './words';

type Props = { row: CostRow; page: Page<Costing> };

const Name = ({ row }: { row: CostRow }) => (
  <Text strong>{[nameOf(row), row.title ? row.sku : null].filter(Boolean).join(' · ')}</Text>
);

function CostForm({ row, page }: Props) {
  const { data: costing, store, isOutdated } = page;
  const { card, save, remove, isPending, message } = useCostForm(row, page);
  const { fields } = card;
  const bar = (
    <BottomBar>
      <ErrorText message={message} />
      <Button
        label={fields.setsPrice ? 'Save cost and price' : 'Save cost'}
        loading={isPending}
        disabled={isOutdated}
        onPress={() => void save()}
      />
    </BottomBar>
  );
  return (
    <StoreScroll page={page} bar={bar}>
      <Name row={row} />
      <CostSum
        costs={hasPurchase(fields) ? costsOf(fields, costing) : undefined}
        rules={costing.rules}
        currency={store.currency}
        price={row.price}
        newPrice={newPriceOf(fields, costing)}
      />
      <Kind {...card} />
      <CostAmounts {...card} />
      <ShopifyPrice {...card} currency={store.currency} />
      {row.item ? (
        <Button
          label="Remove cost"
          variant="quiet"
          disabled={isOutdated || isPending}
          onPress={() => void remove()}
        />
      ) : null}
    </StoreScroll>
  );
}

/** Why a product cannot have a cost here, if it cannot. */
function whyNoCost(row: CostRow) {
  const { sku, variants } = row;
  if (sku && !isUsableSku(sku)) {
    return {
      title: `${sku} cannot have a cost`,
      message:
        'Costs are kept by SKU, with only letters, digits, dots and dashes. Change this SKU in Shopify first.',
    };
  }
  // A new SKU goes to every variant, and the same SKU on each would mix up their stock and parcels.
  if (!sku && variants.length > 1) {
    return {
      title: 'Each variant needs its own SKU',
      message: `${nameOf(row)} has ${variants.length} variants, and an SKU given here would go to all of them. Give each its own SKU in Shopify first, such as RNG010-1 and RNG010-2.`,
    };
  }
  return undefined;
}

function OneCost(page: Page<Costing>) {
  const { key } = useLocalSearchParams<{ key: string }>();
  const found = page.data.rows.find((row) => row.key === key);
  // A product that is given an SKU goes on under that, before this page has closed.
  const [row, setRow] = useState(found);
  if (found && found !== row) setRow(found);

  if (!row) return <EmptyState title="Product not found" message="Shopify may not have it now." />;
  const why = whyNoCost(row);
  return why ? <EmptyState {...why} /> : <CostForm row={row} page={page} />;
}

/** What one product costs the store, and the price it needs. */
export function CostScreen() {
  return (
    <StoreFrame title="Cost" parent="/costing" read={readCosting}>
      {(page) => <OneCost {...page} />}
    </StoreFrame>
  );
}
