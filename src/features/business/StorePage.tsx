import { type Href, useRouter } from 'expo-router';
import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type Area, type Me, StoreGate } from '@/features/auth';
import { spacing } from '@/shared/theme';
import { PullToRefresh, EmptyState, ErrorState, LoadingState, Outdated, Screen } from '@/shared/ui';

import { type StoreRead, useStoreRead } from './useStoreRead';

type Store = NonNullable<Me['store']>;

export type Page<T> = {
  data: T;
  store: Store;
  /** The last read failed. What is shown may be old, so nothing can be saved until a read succeeds. */
  isOutdated: boolean;
  /** It is being read again right now. */
  isReading: boolean;
  /** Shows a change that was just saved, before it is read again. */
  update: (change: (data: T) => T) => void;
  /** Reads this page again, without the rest of the store that pulling down also renews. */
  readAgain: () => Promise<unknown>;
  /** For a page that scrolls by itself, such as a long list. */
  refreshControl: ReactElement<ComponentProps<typeof PullToRefresh>>;
  /** Said above the rest when the newest read failed. */
  outdated: ReactNode;
};

type Props<T> = {
  title: string;
  /** Where the way back leads when the page was opened by itself. */
  parent: Href;
  /** What to read, which can depend on the store, such as on the day it is there. */
  read: StoreRead<T> | ((store: Store) => StoreRead<T>);
  /** At the end of the title's line, and usable while the page is still being read. */
  action?: ReactNode;
  /** Stays above the page while it is read and when that fails, such as a choice of days. */
  above?: ReactNode;
  /** The part of the store it is about, for roles that may open only some. */
  area?: Area;
  children: (page: Page<T>) => ReactNode;
};

type NotLoadedProps = {
  title: string;
  above?: ReactNode;
  error: Error | null;
  onRetry: () => void;
};

/** What there is to see before the page has been read. */
function NotLoaded({ title, above, error, onRetry }: NotLoadedProps) {
  const name = title.toLowerCase();
  return (
    <>
      {above ? <View style={styles.above}>{above}</View> : null}
      {error ? (
        <ErrorState title={`Could not load ${name}`} message={error.message} onRetry={onRetry} />
      ) : (
        <LoadingState label={`Loading ${name}`} />
      )}
    </>
  );
}

function Loaded<T>({ store, reloadStore, title, read, above, children }: PartProps<T>) {
  const query = useStoreRead(store.id, typeof read === 'function' ? read(store) : read);
  const { data, error, isRefetching, dataUpdatedAt, reload } = query;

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
    return <NotLoaded title={title} above={above} error={error} onRetry={() => void reload()} />;
  }
  const refresh = () => {
    void reloadStore();
    void reload();
  };
  return children({
    data,
    store,
    isOutdated: Boolean(error),
    isReading: isRefetching,
    update: query.update,
    readAgain: query.refetch,
    refreshControl: <PullToRefresh refreshing={isRefetching} onRefresh={refresh} />,
    outdated: (
      <Outdated
        error={error}
        generatedAt={error ? new Date(dataUpdatedAt).toISOString() : undefined}
        timezone={store.timezone}
      />
    ),
  });
}

type PartProps<T> = Pick<Props<T>, 'title' | 'read' | 'above' | 'children'> & {
  store: Store;
  reloadStore: () => unknown;
};

/** What the pages about the business share: way back, the read and its states. The page scrolls by itself. */
export function StoreFrame<T>(props: Props<T>) {
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace(props.parent));

  return (
    <Screen title={props.title} onBack={back} action={props.action}>
      <StoreGate area={props.area ?? 'figures'}>
        {(store, reloadStore) => <Loaded store={store} reloadStore={reloadStore} {...props} />}
      </StoreGate>
    </Screen>
  );
}

type ScrollingProps<T> = { page: Page<T>; above?: ReactNode; children: ReactNode };

function Scrolling<T>({ page, above, children }: ScrollingProps<T>) {
  const { bottom } = useSafeAreaInsets();
  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: spacing.lg + bottom }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      refreshControl={page.refreshControl}
    >
      {above}
      {page.outdated}
      {children}
    </ScrollView>
  );
}

/** Cards about the store below each other, for a screen that has its own title. */
export function StoreCards<T>({ children, ...props }: PartProps<T>) {
  return (
    <Loaded {...props}>
      {(page) => (
        <Scrolling page={page} above={props.above}>
          {children(page)}
        </Scrolling>
      )}
    </Loaded>
  );
}

/** The usual page about the business: cards below each other. */
export function StorePage<T>({ children, ...props }: Props<T>) {
  return (
    <StoreFrame {...props}>
      {(page) => (
        <Scrolling page={page} above={props.above}>
          {children(page)}
        </Scrolling>
      )}
    </StoreFrame>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  above: { padding: spacing.lg, paddingBottom: 0 },
});
