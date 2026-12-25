import { type Href, useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { useMe } from '@/features/auth';
import { isKnownTimezone } from '@/shared/format';
import { iconSize, spacing, useColors } from '@/shared/theme';
import { Card, Icon, type IconName, ListRow, Screen } from '@/shared/ui';

import { type Statuses, type Store, useStatuses } from './useStatuses';

type Entry = { label: string; icon: IconName; href: Href; status?: keyof Statuses };

/** Everything about the store besides its daily orders. */
const groups: { title: string; entries: Entry[] }[] = [
  {
    title: 'Couriers',
    entries: [
      {
        label: 'Courier money',
        icon: 'cash-outline',
        href: '/courier-money',
        status: 'courierMoney',
      },
      { label: 'Shipping', icon: 'car-outline', href: '/shipping' },
    ],
  },
  {
    title: 'Stock',
    entries: [
      { label: 'Products', icon: 'bag-handle-outline', href: '/products', status: 'products' },
      { label: 'Packing supplies', icon: 'cube-outline', href: '/supplies', status: 'supplies' },
    ],
  },
  {
    title: 'Results',
    entries: [
      { label: 'Stats', icon: 'stats-chart-outline', href: '/stats' },
      { label: 'Expenses', icon: 'receipt-outline', href: '/expenses', status: 'expenses' },
      { label: 'Marketing', icon: 'megaphone-outline', href: '/marketing' },
    ],
  },
];

function Menu({ statuses }: { statuses: Partial<Statuses> }) {
  const router = useRouter();
  const colors = useColors();

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {groups.map(({ title, entries }) => (
        <Card key={title} title={title}>
          {entries.map(({ label, icon, href, status }) => (
            <ListRow
              key={label}
              label={label}
              details={status && statuses[status]}
              onPress={() => router.push(href)}
              before={<Icon name={icon} size={iconSize.md} color={colors.brand} />}
              after={<Icon name="chevron-forward" size={iconSize.sm} color={colors.textMuted} />}
            />
          ))}
        </Card>
      ))}
    </ScrollView>
  );
}

function MenuWithStatuses({ store }: { store: Store }) {
  return <Menu statuses={useStatuses(store)} />;
}

/** The store's figures only count once the phone can show it truthfully, as its pages say. */
const storeToRead = (store: Store | null | undefined) =>
  store && isKnownTimezone(store.timezone) ? store : undefined;

/** The way to every page about the store, each saying in a few words what needs a look there. */
export function BusinessScreen() {
  const store = storeToRead(useMe().data?.store);

  return (
    <Screen title="Business">
      {store ? <MenuWithStatuses key={store.id} store={store} /> : <Menu statuses={{}} />}
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { padding: spacing.lg, gap: spacing.md } });
