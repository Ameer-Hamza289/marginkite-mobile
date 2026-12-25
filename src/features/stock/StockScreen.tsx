import { useMemo } from 'react';

import { type Page, SearchList, StoreFrame } from '@/features/business';

import { readStock, type Stock } from './api';
import { StockCard } from './StockRow';
import { byStock, filters, searchedIn } from './words';

function AllStock(page: Page<Stock>) {
  const { products, days } = page.data;
  const fewestFirst = useMemo(() => byStock(products), [products]);
  return (
    <SearchList
      page={page}
      rows={fewestFirst}
      keyOf={({ id }) => id}
      filters={filters}
      textOf={searchedIn}
      what="stock"
      placeholder="Search name or SKU"
      renderItem={({ item }) => <StockCard product={item} days={days} />}
      ifNone={{ title: 'No products yet', message: 'Active products in Shopify show here.' }}
    />
  );
}

/** How much is left of everything on sale. */
export function StockScreen() {
  return (
    <StoreFrame title="All stock" parent="/" read={readStock} area="stock">
      {(page) => <AllStock {...page} />}
    </StoreFrame>
  );
}
