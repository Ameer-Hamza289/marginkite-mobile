import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { type Page, StorePage } from '@/features/business';
import { Button, EmptyState, ErrorText, Text } from '@/shared/ui';

import { type Costing, type CostRow, readCosting } from './api';
import { CostAmounts, Kind, ShopifyPrice } from './CostFields';
import { CostSum } from './CostSum';
import { costsOf, fieldsOf } from './fields';
import { useCostForm, useCostRemoval } from './useCostForm';
import { nameOf } from './words';

type Props = { row: CostRow; page: Page<Costing> };

const Name = ({ row }: { row: CostRow }) => (
  <Text strong>{[nameOf(row), row.title ? row.sku : null].filter(Boolean).join(' · ')}</Text>
);

function CostForm({ row, page }: Props) {
  const { data: costing, store, isOutdated } = page;
  const { fields, problems, onChange, save, saving } = useCostForm(row, page);
  const removal = useCostRemoval(row, store.id);
  const form = { row, costing, fields, problems, onChange };
  const isIncomplete = Object.keys(problems).length > 0;
  return (
    <>
      <Name row={row} />
      <CostSum
        costs={costsOf(fields)}
        rules={costing.rules}
        currency={store.currency}
        price={row.price}
      />
      <Kind {...form} />
      <CostAmounts {...form} />
      <ShopifyPrice {...form} />
      <ErrorText
        message={isIncomplete ? 'Not saved yet. Correct what is marked.' : saving.problem}
      />
      <Button
        label={fields.setsPrice ? 'Save cost and price' : 'Save cost'}
        loading={saving.isPending}
        disabled={isOutdated || removal.isPending}
        onPress={() => void save()}
      />
      <ErrorText message={removal.problem} />
      {row.item ? (
        <Button
          label="Remove cost"
          variant="quiet"
          loading={removal.isPending}
          disabled={isOutdated || saving.isPending}
          onPress={() => void removal.remove()}
        />
      ) : null}
    </>
  );
}

/** For staff, who can look but not change it. */
function CostOnly({ row, page: { data, store } }: Props) {
  if (!row.item) {
    return <EmptyState title="No cost yet" message="The owner or a manager can add it." />;
  }
  return (
    <>
      <Name row={row} />
      <CostSum
        costs={costsOf(fieldsOf(row, data))}
        rules={data.rules}
        currency={store.currency}
        price={row.price}
      />
    </>
  );
}

function OneCost(page: Page<Costing>) {
  const { key } = useLocalSearchParams<{ key: string }>();
  const found = page.data.rows.find((row) => row.key === key);
  // A product that is given an SKU goes on under that, before this page has closed.
  const [row, setRow] = useState(found);
  if (found && found !== row) setRow(found);

  if (!row) return <EmptyState title="Product not found" message="Shopify may not have it now." />;
  return page.canChange ? <CostForm row={row} page={page} /> : <CostOnly row={row} page={page} />;
}

/** What one product costs the store, and the price it needs. */
export function CostScreen() {
  return (
    <StorePage title="Cost" parent="/costing" read={readCosting}>
      {(page) => <OneCost {...page} />}
    </StorePage>
  );
}
