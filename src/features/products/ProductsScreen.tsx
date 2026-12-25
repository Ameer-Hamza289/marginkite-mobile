import { useRouter } from 'expo-router';
import { useCallback, useDeferredValue, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type Page, StoreFrame } from '@/features/business';
import { spacing } from '@/shared/theme';
import { Chip, EmptyState, Text, TextField } from '@/shared/ui';

import { type ListedProduct, MOST_PRODUCTS, readProducts } from './api';
import { ProductRow } from './ProductRow';
import { type Filter, filters, isFound } from './words';

type Listed = { products: ListedProduct[] };

type FiltersProps = { products: ListedProduct[]; chosen: Filter; onChoose: (id: Filter) => void };

function Filters({ products, chosen, onChoose }: FiltersProps) {
  return (
    <ScrollView
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      style={styles.strip}
      contentContainerStyle={styles.filters}
    >
      {filters.map(({ id, label, takes }) => (
        <Chip
          key={id}
          label={label}
          count={products.filter(takes).length}
          selected={id === chosen}
          onPress={() => onChoose(id)}
        />
      ))}
    </ScrollView>
  );
}

function SearchBox({ typed, onType }: { typed: string; onType: (typed: string) => void }) {
  return (
    <View style={styles.search}>
      <TextField
        label="Search products"
        hidesLabel
        icon="search"
        placeholder="Search name or SKU"
        value={typed}
        onChangeText={onType}
        autoCorrect={false}
        returnKeyType="search"
      />
    </View>
  );
}

function NoProducts({ count }: { count: number }) {
  if (!count) {
    return <EmptyState title="No products yet" message="Products you add in Shopify show here." />;
  }
  // Only the products changed last came, so one that exists can be missing from them.
  const message =
    count >= MOST_PRODUCTS
      ? `No product matches among the ${MOST_PRODUCTS} changed last. Look for older ones in Shopify.`
      : 'No product matches. Try another word or filter.';
  return <EmptyState title="Nothing found" message={message} />;
}

function ProductList({ data, store, refreshControl, outdated }: Page<Listed>) {
  const { products } = data;
  const { bottom } = useSafeAreaInsets();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');
  const [typed, setTyped] = useState('');
  const searched = useDeferredValue(typed.trim());
  const { takes } = filters.find(({ id }) => id === filter)!;
  const shown = products.filter((product) => takes(product) && isFound(product, searched));
  const open = useCallback(
    (id: string) => router.push({ pathname: '/products/[id]', params: { id } }),
    [router],
  );

  return (
    <View style={styles.fill}>
      <SearchBox typed={typed} onType={setTyped} />
      <Filters products={products} chosen={filter} onChoose={setFilter} />
      <FlatList
        // Another filter starts at its first product, not where the last one was scrolled to.
        key={filter}
        data={shown}
        keyExtractor={({ numericId }) => numericId}
        renderItem={({ item }) => (
          <ProductRow product={item} currency={store.currency} onOpen={open} />
        )}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.list, { paddingBottom: spacing.lg + bottom }]}
        refreshControl={refreshControl}
        ListHeaderComponent={<View>{outdated}</View>}
        ListEmptyComponent={<NoProducts count={products.length} />}
        ListFooterComponent={
          products.length >= MOST_PRODUCTS ? (
            <Text size="label" color="textMuted">
              {`These are the ${MOST_PRODUCTS} products changed last. Shopify has the rest.`}
            </Text>
          ) : undefined
        }
      />
    </View>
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

const styles = StyleSheet.create({
  fill: { flex: 1 },
  search: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  // Without these a horizontal list takes half the screen's height, or is cut off at a large font size.
  strip: { flexGrow: 0, flexShrink: 0 },
  filters: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  list: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
});
