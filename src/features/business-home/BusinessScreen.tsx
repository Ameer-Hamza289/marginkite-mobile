import { type Href, useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { type Area, mayOpen, StoreGate } from '@/features/auth';
import { iconSize, spacing, useColors } from '@/shared/theme';
import { Card, EmptyState, Icon, type IconName, ListRow, Screen } from '@/shared/ui';

import { type StatusName, type Statuses, type Store, useStatuses } from './useStatuses';

type Entry = {
  label: string;
  icon: IconName;
  href: Href;
  /** What its page would say first, read only for someone who may open that page. */
  status?: StatusName;
  /** For roles that may open only a part. Most of it is about figures. */
  area?: Area;
};
type Group = { title: string; entries: Entry[] };

/** Everything about the store besides its daily orders. */
const groups: Group[] = [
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
      { label: 'Costing', icon: 'pricetags-outline', href: '/costing' },
      {
        label: 'Packing supplies',
        icon: 'cube-outline',
        href: '/supplies',
        status: 'supplies',
        area: 'stock',
      },
    ],
  },
  {
    title: 'Results',
    entries: [
      { label: 'Stats', icon: 'stats-chart-outline', href: '/stats' },
      { label: 'Strategy', icon: 'trending-up-outline', href: '/strategy' },
      { label: 'Expenses', icon: 'receipt-outline', href: '/expenses', status: 'expenses' },
      { label: 'Marketing', icon: 'megaphone-outline', href: '/marketing' },
    ],
  },
  {
    title: 'How it runs',
    entries: [
      { label: 'Automation', icon: 'flash-outline', href: '/automation' },
      { label: 'Settings', icon: 'settings-outline', href: '/settings' },
    ],
  },
];

/** The groups as a role may open them, leaving out those with nothing left. */
const groupsFor = (role: Store['role']) =>
  groups
    .map(({ title, entries }) => ({
      title,
      entries: entries.filter(({ area = 'figures' }) => mayOpen(role, area)),
    }))
    .filter(({ entries }) => entries.length);

const statusesOf = (open: Group[]) =>
  new Set(open.flatMap(({ entries }) => entries.flatMap(({ status }) => status ?? [])));

function Menu({ open, statuses }: { open: Group[]; statuses: Statuses }) {
  const router = useRouter();
  const colors = useColors();

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {open.map(({ title, entries }) => (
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

/** Only the pages the role may open, so that no read is made that the server would refuse. */
function MenuFor({ store }: { store: Store }) {
  const open = groupsFor(store.role);
  const statuses = useStatuses(store, statusesOf(open));
  if (!open.length) {
    return (
      <EmptyState title="Not open to your role" message="Ask the store owner if you need this." />
    );
  }
  return <Menu open={open} statuses={statuses} />;
}

/** The way to every page about the store, each saying in a few words what needs a look there. */
export function BusinessScreen() {
  return (
    <Screen title="Business">
      <StoreGate>{(store) => <MenuFor key={store.id} store={store} />}</StoreGate>
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { padding: spacing.lg, gap: spacing.md } });
