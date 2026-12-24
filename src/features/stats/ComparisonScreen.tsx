import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { type Page, StorePage } from '@/features/business';
import { dayIn } from '@/shared/format';
import { spacing } from '@/shared/theme';
import { Card, Chip, DetailRow, EmptyState, Text } from '@/shared/ui';

import { type Compared, readCompared } from './api';
import { mainRows, otherRows, type Row, shownOf } from './compare';
import { notesOn, onlyLast60Days } from './notes';
import { type Comparison, comparisonFor, daysOf } from './periods';
import { SalesBars } from './SalesBars';
import { WhereFrom } from './WhereFrom';

const Rows = ({ rows }: { rows: Row[] }) =>
  rows.map(({ label, value, before, change }) => (
    <DetailRow key={label} title={label} details={before} value={value} {...change} />
  ));

/** Which other month to hold a month against. */
function Against({ comparison }: { comparison: Comparison }) {
  const router = useRouter();
  const { against } = comparison;
  if (!against) return null;
  return (
    <View style={styles.chips}>
      <Chip
        label="The month before"
        selected={against === 'month'}
        onPress={() => router.setParams({ against: 'month' })}
      />
      <Chip
        label="A year earlier"
        selected={against === 'year'}
        onPress={() => router.setParams({ against: 'year' })}
      />
    </View>
  );
}

type CardsProps = { page: Page<Compared>; comparison: Comparison };

function ComparisonCards({ page, comparison }: CardsProps) {
  const { data, store } = page;
  const shown = shownOf(data);
  if (!shown) {
    const since = 'hidden' in data.now ? data.now.orderHistoryFrom : '';
    return <EmptyState title="These days cannot be counted" message={onlyLast60Days(since)} />;
  }
  const { currency, timezone } = store;
  const { now, before } = shown;
  const input = { now, before, currency, timezone };
  const { name } = comparison.before;

  return (
    <>
      <Against comparison={comparison} />
      <Card title={daysOf(comparison.now)} icon="calendar-outline">
        <Text size="label" color="textMuted">
          Compared with {daysOf(comparison.before)}
        </Text>
        <Rows rows={mainRows(input, comparison)} />
      </Card>
      <SalesBars now={now} before={before} comparison={comparison} currency={currency} />
      <Card title="What was left of it" icon="wallet-outline">
        <Rows rows={otherRows(input, comparison)} />
      </Card>
      <WhereFrom now={now} before={before} beforeName={name} currency={currency} />
      <Card title="Good to know" icon="information-circle-outline">
        {notesOn(data, now, comparison).map((note) => (
          <Text key={note} size="label" color="textMuted">
            {note}
          </Text>
        ))}
      </Card>
    </>
  );
}

/** Reads the clock once: a page left open over midnight stays about the day it was opened for. */
export function ComparisonScreen() {
  const { period, against } = useLocalSearchParams<{ period: string; against?: string }>();
  const [opened] = useState(() => new Date());
  const comparisonIn = (timezone: string) =>
    comparisonFor(period, dayIn(timezone, opened), against);
  // The title is needed before the store is read. The day hardly matters for it.
  const title = comparisonIn('UTC')?.title ?? 'Stats';

  return (
    <StorePage
      title={title}
      parent="/stats"
      read={({ timezone }) => {
        const { now, before } =
          comparisonIn(timezone) ?? comparisonFor('today', dayIn(timezone, opened))!;
        return readCompared(now, before);
      }}
    >
      {(page) => {
        const comparison = comparisonIn(page.store.timezone);
        if (comparison) return <ComparisonCards page={page} comparison={comparison} />;
        return <EmptyState title="Nothing to compare" message="Go back and pick other days." />;
      }}
    </StorePage>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
