import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { StorePage } from '@/features/business';
import { dayIn } from '@/shared/format';
import { iconSize, spacing, useColors } from '@/shared/theme';
import { Card, Chip, ErrorText, Icon, ListRow } from '@/shared/ui';

import { readMonths } from './api';
import { AllMonths, MonthBars, SourceNotes, ThisMonth } from './MonthCards';
import { onlyLast60Days } from './notes';

const comparisons: { label: string; href: Href }[] = [
  { label: 'Today and yesterday', href: '/stats/today' },
  { label: 'This week and last week', href: '/stats/week' },
  { label: 'This year and last year', href: '/stats/year' },
  { label: 'Pick two periods', href: '/stats/pick' },
];

function Compare() {
  const router = useRouter();
  const colors = useColors();
  return (
    <Card title="Compare" icon="git-compare-outline">
      {comparisons.map(({ label, href }) => (
        <ListRow
          key={label}
          label={label}
          onPress={() => router.push(href)}
          after={<Icon name="chevron-forward" size={iconSize.sm} color={colors.textMuted} />}
        />
      ))}
    </Card>
  );
}

const COUNTS = [6, 12];
/**
 * Read once, so that a change of chip shows at once: a new read could take a minute and a half, with the
 * whole page waiting on it.
 */
const MONTHS_READ = Math.max(...COUNTS);

/** The store month by month, and the way to compare any of its days. */
export function StatsScreen() {
  const [count, setCount] = useState(COUNTS[0]!);
  return (
    <StorePage title="Stats" parent="/business" read={readMonths(MONTHS_READ)}>
      {({ data, store }) => {
        const { orderHistoryFrom } = data;
        const months = data.months.slice(-count);
        const { currency, timezone } = store;
        const cards = { months, currency, today: dayIn(timezone, new Date()) };
        const isCut = months.some((month) => 'hidden' in month || 'countedFrom' in month);
        return (
          <>
            <ThisMonth {...cards} />
            {isCut && orderHistoryFrom ? (
              <ErrorText message={onlyLast60Days(orderHistoryFrom)} />
            ) : null}
            <SourceNotes months={months} />
            <Compare />
            <View style={styles.chips}>
              {COUNTS.map((one) => (
                <Chip
                  key={one}
                  label={`${one} months`}
                  selected={one === count}
                  onPress={() => setCount(one)}
                />
              ))}
            </View>
            <MonthBars {...cards} />
            <AllMonths {...cards} />
          </>
        );
      }}
    </StorePage>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
