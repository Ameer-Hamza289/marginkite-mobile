import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type Me, StoreGate } from '@/features/auth';
import { spacing, useColors } from '@/shared/theme';
import { EmptyState, ErrorState, LoadingState, Outdated, Screen } from '@/shared/ui';

import { type StoreRead, useStoreRead } from './useStoreRead';

type Store = NonNullable<Me['store']>;

export type Page<T> = {
  data: T;
  store: Store;
  /** Staff can look, but the server lets only these two change the store's money and settings. */
  canChange: boolean;
  reload: () => Promise<unknown>;
};

type Props<T> = {
  title: string;
  /** Where the way back leads when the page was opened by itself. */
  parent: '/business' | '/courier-money';
  read: StoreRead<T>;
  children: (page: Page<T>) => ReactNode;
};

function Loaded<T>({ store, reloadStore, title, read, children }: LoadedProps<T>) {
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  const { data, error, isRefetching, reload } = useStoreRead(store.id, read);

  if (data === null) {
    return (
      <EmptyState
        title="Shopify is not connected"
        message={`Connect Shopify on the web dashboard to see ${title.toLowerCase()}.`}
        action={{ label: 'Check again', onPress: () => void reload() }}
      />
    );
  }
  if (data === undefined) {
    if (error) return <ErrorState message={error.message} onRetry={() => void reload()} />;
    return <LoadingState label={`Loading ${title.toLowerCase()}`} />;
  }
  const refresh = () => {
    void reloadStore();
    void reload();
  };
  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: spacing.lg + bottom }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      refreshControl={
        <RefreshControl refreshing={isRefetching} onRefresh={refresh} tintColor={colors.brand} />
      }
    >
      <Outdated error={error} timezone={store.timezone} />
      {children({ data, store, canChange: store.role !== 'staff', reload })}
    </ScrollView>
  );
}

type LoadedProps<T> = Props<T> & { store: Store; reloadStore: () => unknown };

/** The frame the pages about the business share: way back, the read and its states. */
export function StorePage<T>(props: Props<T>) {
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace(props.parent));

  return (
    <Screen title={props.title} onBack={back}>
      <StoreGate>
        {(store, reloadStore) => <Loaded store={store} reloadStore={reloadStore} {...props} />}
      </StoreGate>
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { padding: spacing.lg, gap: spacing.md } });
