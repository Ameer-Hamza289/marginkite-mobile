import type { ReactElement } from 'react';
import { FlatList, RefreshControl, StyleSheet } from 'react-native';

import { spacing, useColors } from '@/shared/theme';

import { ParcelRow } from './ParcelRow';
import type { WaitingParcels } from './useWaitingParcels';

type Props = {
  parcels: WaitingParcels;
  currency: string;
  header: ReactElement;
  empty: ReactElement;
};

export function ParcelList({ parcels, currency, header, empty }: Props) {
  const colors = useColors();
  return (
    <FlatList
      data={parcels.waiting}
      keyExtractor={({ tracking }) => tracking}
      renderItem={({ item }) => (
        <ParcelRow
          parcel={item}
          currency={currency}
          ticked={parcels.isTicked(item.tracking)}
          onToggle={() => parcels.toggle(item.tracking)}
        />
      )}
      ListHeaderComponent={header}
      ListHeaderComponentStyle={styles.header}
      ListEmptyComponent={empty}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={parcels.refreshing}
          onRefresh={() => void parcels.reload()}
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
