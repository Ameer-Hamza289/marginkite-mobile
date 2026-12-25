import type { ReactElement, ReactNode } from 'react';
import { useDeferredValue, useState } from 'react';
import { FlatList, type ListRenderItem, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '@/shared/theme';
import { Chip, EmptyState, TextField } from '@/shared/ui';

import type { Page } from './StorePage';

type Filter<Row> = { id: string; label: string; takes: (row: Row) => boolean };

type Props<Row> = {
  page: Pick<Page<unknown>, 'refreshControl' | 'outdated'>;
  rows: Row[];
  keyOf: (row: Row) => string;
  /** The first one is chosen to begin with. */
  filters: readonly Filter<Row>[];
  /** What the search looks in, such as a name and an SKU. */
  textOf: (row: Row) => string;
  /** What the rows are, such as "products". */
  what: string;
  placeholder: string;
  renderItem: ListRenderItem<Row>;
  /** Above the rows, and scrolling with them. */
  header?: ReactNode;
  footer?: ReactElement;
  /** Said when nothing matches, for a list that is not all there is. */
  ifNotFound?: string;
  /** Said when there is not one row, whatever is searched. */
  ifNone: { title: string; message: string };
};

type FiltersProps<Row> = {
  rows: Row[];
  filters: readonly Filter<Row>[];
  chosen: string;
  onChoose: (id: string) => void;
};

function Filters<Row>({ rows, filters, chosen, onChoose }: FiltersProps<Row>) {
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
          count={rows.filter(takes).length}
          selected={id === chosen}
          onPress={() => onChoose(id)}
        />
      ))}
    </ScrollView>
  );
}

/** Every word typed has to be somewhere in the text. */
function isFound(text: string, typed: string): boolean {
  const searched = text.toLowerCase();
  return typed
    .toLowerCase()
    .split(/\s+/)
    .every((word) => searched.includes(word));
}

type SearchProps = Pick<Props<unknown>, 'what' | 'placeholder'> & {
  typed: string;
  onType: (typed: string) => void;
};

function Search({ what, placeholder, typed, onType }: SearchProps) {
  return (
    <View style={styles.search}>
      <TextField
        label={`Search ${what}`}
        hidesLabel
        icon="search"
        placeholder={placeholder}
        value={typed}
        onChangeText={onType}
        onClear={() => onType('')}
        clearLabel="Clear search"
        autoCorrect={false}
        returnKeyType="search"
      />
    </View>
  );
}

/** A long list of the store, to search and to filter. It goes in a `StoreFrame`, as it scrolls by itself. */
export function SearchList<Row>(props: Props<Row>) {
  const { page, rows, keyOf, filters, textOf, what, header, ifNone, ifNotFound } = props;
  const { bottom } = useSafeAreaInsets();
  const [chosen, setChosen] = useState(filters[0]!.id);
  const [typed, setTyped] = useState('');
  const searched = useDeferredValue(typed.trim());
  const { takes } = filters.find(({ id }) => id === chosen)!;
  const shown = rows.filter((row) => takes(row) && isFound(textOf(row), searched));
  const nothing = rows.length
    ? {
        title: 'Nothing found',
        message: ifNotFound ?? 'Nothing matches. Try another word or filter.',
      }
    : ifNone;

  return (
    <View style={styles.fill}>
      <Search what={what} placeholder={props.placeholder} typed={typed} onType={setTyped} />
      <Filters rows={rows} filters={filters} chosen={chosen} onChoose={setChosen} />
      <FlatList
        // Another filter starts at its first row, not where the last one was scrolled to.
        key={chosen}
        data={shown}
        keyExtractor={keyOf}
        renderItem={props.renderItem}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.list, { paddingBottom: spacing.lg + bottom }]}
        refreshControl={page.refreshControl}
        ListHeaderComponent={
          <View style={styles.header}>
            {page.outdated}
            {header}
          </View>
        }
        ListEmptyComponent={<EmptyState {...nothing} />}
        ListFooterComponent={props.footer}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  search: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  // Without these a horizontal list takes half the screen's height, or is cut off at a large font size.
  strip: { flexGrow: 0, flexShrink: 0 },
  filters: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  list: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
  header: { gap: spacing.md },
});
