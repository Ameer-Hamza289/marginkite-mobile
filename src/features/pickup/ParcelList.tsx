import { type ReactElement, useEffect, useRef } from 'react';
import { FlatList, RefreshControl, StyleSheet } from 'react-native';

import { spacing, useColors } from '@/shared/theme';

import { ParcelRow } from './ParcelRow';
import type { Parcel } from './schemas';
import type { SheetNews } from './sheetNews';
import type { Ticks } from './useTicks';

type Props = {
  parcels?: Parcel[];
  currency: string;
  ticks: Ticks;
  news: SheetNews;
  refreshing: boolean;
  onRefresh: () => void;
  header: ReactElement;
  empty: ReactElement;
};

/** News stands above the parcels, which may be scrolled out of sight. */
function useScrollToNews({ sheet, failure }: SheetNews) {
  const list = useRef<FlatList<Parcel>>(null);
  useEffect(() => {
    if (sheet || failure) list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [sheet, failure]);
  return list;
}

export function ParcelList({ parcels, currency, ticks, news, ...list }: Props) {
  const colors = useColors();
  return (
    <FlatList
      ref={useScrollToNews(news)}
      data={parcels}
      keyExtractor={({ tracking }) => tracking}
      renderItem={({ item }) => (
        <ParcelRow
          parcel={item}
          currency={currency}
          ticked={ticks.isTicked(item.tracking)}
          isOnSheet={news.made.includes(item.tracking)}
          onToggle={() => ticks.toggle(item.tracking)}
        />
      )}
      ListHeaderComponent={list.header}
      ListHeaderComponentStyle={styles.header}
      ListEmptyComponent={list.empty}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={list.refreshing}
          onRefresh={list.onRefresh}
          tintColor={colors.brand}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingTop: 0, gap: spacing.sm },
  header: { gap: spacing.md, paddingBottom: spacing.sm },
});
