import { type Href, useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { iconSize, spacing, useColors } from '@/shared/theme';
import { Card, Icon, type IconName, ListRow, Screen } from '@/shared/ui';

type Entry = { label: string; icon: IconName; href: Href };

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
      { label: 'Supplies', icon: 'cube-outline', href: '/supplies' },
    ],
  },
  {
    title: 'Money',
    entries: [
      { label: 'Courier money', icon: 'cash-outline', href: '/courier-money' },
      { label: 'Expenses', icon: 'receipt-outline', href: '/expenses' },
    ],
  },
];

export function BusinessScreen() {
  const router = useRouter();
  const colors = useColors();

  return (
    <Screen title="Business">
      <ScrollView contentContainerStyle={styles.content}>
        {groups.map(({ title, entries }) => (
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
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { padding: spacing.lg, gap: spacing.md } });
