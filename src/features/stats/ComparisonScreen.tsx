import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useMe } from '@/features/auth';
import { type Page, StorePage } from '@/features/business';
import { isKnownTimezone, useStoreDay } from '@/shared/format';
import { spacing } from '@/shared/theme';
import { Card, Chip, DetailRow, EmptyState, Text } from '@/shared/ui';

import { type Compared, readCompared } from './api';
import { areWhole, mainRows, otherRows, type Row, shownOf } from './compare';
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

/** While other days are read, the last ones stay, under their own names. */
function Reading({ comparison }: { comparison: Comparison }) {
  return (
    <Text size="label" color="textMuted" accessibilityRole="progressbar">
      {`Reading ${daysOf(comparison.now)} and ${daysOf(comparison.before)}…`}
    </Text>
  );
}

type CardsProps = { page: Page<Compared>; asked: Comparison };

function ComparisonCards({ page, asked }: CardsProps) {
  const { data, store } = page;
  const { comparison } = data;
  const reading = page.isPlaceholder ? <Reading comparison={asked} /> : null;
  const shown = shownOf(data);
  if (!shown) {
    const since = 'hidden' in data.now ? data.now.orderHistoryFrom : '';
    return (
      <>
        {reading}
        <EmptyState title="These days cannot be counted" message={onlyLast60Days(since)} />
      </>
    );
  }
  const { currency, timezone } = store;
  const { now, before } = shown;
  const input = { now, before, currency, timezone };
  const { name } = comparison.before;

  return (
    <>
      {reading}
      <Card title={daysOf(comparison.now)} icon="calendar-outline">
        <Text size="label" color="textMuted">
          Compared with {daysOf(comparison.before)}
        </Text>
        <Rows rows={mainRows(input, comparison)} />
      </Card>
      <SalesBars now={now} before={before} comparison={comparison} currency={currency} />
      <Card title="More figures" icon="wallet-outline">
        <Rows rows={otherRows(input, comparison)} />
      </Card>
      <WhereFrom
        now={now}
        before={before}
        beforeName={comparison.isToday ? 'All of yesterday' : name}
        isComparable={!comparison.isToday && Boolean(before && areWhole(now, before))}
        currency={currency}
      />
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

/** The day it is at the store. It is needed for the title too, which shows before the store is read. */
function useToday() {
  const zone = useMe().data?.store?.timezone ?? 'UTC';
  return useStoreDay(isKnownTimezone(zone) ? zone : 'UTC');
}

/** At midnight, a page about today goes on with the new day. */
export function ComparisonScreen() {
  const { period, against } = useLocalSearchParams<{ period: string; against?: string }>();
  const today = useToday();
  const comparison = comparisonFor(period, today, against);
  const asked = comparison ?? comparisonFor('today', today)!;

  return (
    <StorePage
      title={comparison?.title ?? 'Stats'}
      parent="/stats"
      read={readCompared(asked)}
      above={<Against comparison={asked} />}
    >
      {(page) =>
        comparison ? (
          <ComparisonCards page={page} asked={comparison} />
        ) : (
          <EmptyState title="Nothing to compare" message="Go back and pick other days." />
        )
      }
    </StorePage>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
