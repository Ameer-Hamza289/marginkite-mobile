import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { type Page, SearchList, StoreFrame } from '@/features/business';
import { Button, Text } from '@/shared/ui';

import { type ListedProduct, MOST_PRODUCTS, readProducts } from './api';
import { ProductRow } from './ProductRow';
import { filters, searchedIn } from './words';

function ProductList(page: Page<{ products: ListedProduct[] }>) {
  const { products } = page.data;
  const { currency } = page.store;
  const router = useRouter();
  const open = useCallback(
    (id: string) => router.push({ pathname: '/products/[id]', params: { id } }),
    [router],
  );

  return (
    <SearchList
      page={page}
      rows={products}
      keyOf={({ numericId }) => numericId}
      filters={filters}
      textOf={searchedIn}
      what="products"
      placeholder="Search name or SKU"
      renderItem={({ item }) => <ProductRow product={item} currency={currency} onOpen={open} />}
      // Only the products changed last came, so one that exists can be missing from them.
      ifNotFound={
        products.length >= MOST_PRODUCTS
          ? `No product matches among the ${MOST_PRODUCTS} changed last. Look for older ones in Shopify.`
          : undefined
      }
      header={<Button label="Add product" onPress={() => router.push('/products/new')} />}
      ifNone={{
        title: 'No products yet',
        message: 'Products you add here or in Shopify show here.',
      }}
      footer={
        products.length >= MOST_PRODUCTS ? (
          <Text size="label" color="textMuted">
            {`These are the ${MOST_PRODUCTS} products changed last. Shopify has the rest.`}
          </Text>
        ) : undefined
      }
    />
  );
}

/** Everything the store sells, with what it costs and how much is left. */
export function ProductsScreen() {
  return (
    <StoreFrame title="Products" parent="/business" read={readProducts}>
      {(page) => <ProductList {...page} />}
    </StoreFrame>
  );
}
