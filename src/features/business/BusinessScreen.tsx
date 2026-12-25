import { type Href, useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { type Area, mayOpen, StoreGate } from '@/features/auth';
import { iconSize, spacing, useColors } from '@/shared/theme';
import { Card, EmptyState, Icon, type IconName, ListRow, Screen } from '@/shared/ui';

type Entry = {
  label: string;
  icon: IconName;
  href: Href;
  /** For roles that may open only a part. Most of it is about figures. */
  area?: Area;
};

/** Everything about the store besides its daily orders. */
const groups: { title: string; entries: Entry[] }[] = [
  {
    title: 'Results',
    entries: [
      { label: 'Stats', icon: 'stats-chart-outline', href: '/stats' },
      { label: 'Strategy', icon: 'trending-up-outline', href: '/strategy' },
      { label: 'Marketing', icon: 'megaphone-outline', href: '/marketing' },
      { label: 'Shipping', icon: 'car-outline', href: '/shipping' },
    ],
  },
  {
    title: 'Stock',
    entries: [
      { label: 'Products', icon: 'bag-handle-outline', href: '/products' },
      { label: 'Costing', icon: 'pricetags-outline', href: '/costing' },
      { label: 'Packing supplies', icon: 'cube-outline', href: '/supplies', area: 'stock' },
    ],
  },
  {
    title: 'Money',
    entries: [
      { label: 'Courier money', icon: 'cash-outline', href: '/courier-money' },
      { label: 'Expenses', icon: 'receipt-outline', href: '/expenses' },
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

function Entries({ role }: { role: Parameters<typeof mayOpen>[0] }) {
  const router = useRouter();
  const colors = useColors();
  const open = groups
    .map(({ title, entries }) => ({
      title,
      entries: entries.filter(({ area = 'figures' }) => mayOpen(role, area)),
    }))
    .filter(({ entries }) => entries.length);
  if (!open.length) {
    return (
      <EmptyState title="Not open to your role" message="Ask the store owner if you need this." />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {open.map(({ title, entries }) => (
        <Card key={title} title={title}>
          {entries.map(({ label, icon, href }) => (
            <ListRow
              key={label}
              label={label}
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

export function BusinessScreen() {
  return (
    <Screen title="Business">
      <StoreGate>{({ role }) => <Entries role={role} />}</StoreGate>
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { padding: spacing.lg, gap: spacing.md } });
