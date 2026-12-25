import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { type Page, SearchList, StoreFrame } from '@/features/business';
import { money, percent } from '@/shared/format';
import { Button, ButtonRow, Card, FigureRow, Stat } from '@/shared/ui';

import { type Costing, type CostRow as Row, readCosting } from './api';
import { CostRow } from './CostRow';
import { SendCosts } from './SendCosts';
import { filters, searchedIn, summaryOf } from './words';

function Summary({ rows, currency }: { rows: Row[]; currency: string }) {
  const { sold, costed, inStock, margin } = summaryOf(rows);
  return (
    <Card tone="ink">
      <Stat label="Products with a cost" value={`${costed} of ${sold}`} large />
      {margin === null ? null : (
        <FigureRow label="Average margin, before ads" value={percent(margin)} />
      )}
      <FigureRow label="Stock, at what you paid" value={money(inStock, currency)} />
    </Card>
  );
}

function CostList(page: Page<Costing>) {
  const { rows } = page.data;
  const { currency } = page.store;
  const router = useRouter();
  const open = useCallback(
    (key: string) => router.push({ pathname: '/costing/[key]', params: { key } }),
    [router],
  );
  return (
    <SearchList
      page={page}
      rows={rows}
      keyOf={({ key }) => key}
      filters={filters}
      textOf={searchedIn}
      what="costs"
      placeholder="Search name or SKU"
      renderItem={({ item }) => <CostRow row={item} currency={currency} onOpen={open} />}
      header={
        <>
          <Summary rows={rows} currency={currency} />
          <ButtonRow>
            <Button
              label="Try a price"
              variant="secondary"
              onPress={() => router.push('/costing/calculator')}
            />
            <Button
              label="Pricing rules"
              variant="secondary"
              onPress={() => router.push('/costing/rules')}
            />
          </ButtonRow>
          <SendCosts page={page} />
        </>
      }
      ifNone={{ title: 'No products yet', message: 'Products you add in Shopify show here.' }}
    />
  );
}

/** What each product costs the store, and whether its price leaves enough. */
export function CostingScreen() {
  return (
    <StoreFrame title="Costing" parent="/business" read={readCosting}>
      {(page) => <CostList {...page} />}
    </StoreFrame>
  );
}
