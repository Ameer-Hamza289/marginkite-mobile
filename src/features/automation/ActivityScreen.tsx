import { StyleSheet, View } from 'react-native';

import { type Page, SearchList, StoreFrame } from '@/features/business';
import { whenText } from '@/shared/format';
import { iconSize, spacing, useColors } from '@/shared/theme';
import { Card, Icon, type IconName, Text } from '@/shared/ui';

import { type Event, readActivity } from './api';

const needsLook = ({ type }: Event) => type === 'error' || type === 'review';

const filters = [
  { id: 'all', label: 'All', takes: () => true },
  { id: 'look', label: 'Needs a look', takes: needsLook },
  { id: 'auto', label: 'Automatic', takes: ({ source }: Event) => source === 'auto' },
];

type Mark = { word: string; icon: IconName; tone: 'danger' | 'text' };

const marks: Record<string, Mark> = {
  error: { word: 'Problem', icon: 'alert-circle', tone: 'danger' },
  review: { word: 'Needs a look', icon: 'eye-outline', tone: 'text' },
};

/** Says in words, not only in colour, that an event needs the person. */
function EventMark({ word, icon, tone }: Mark) {
  const colors = useColors();
  return (
    <View style={styles.mark}>
      <Icon name={icon} size={iconSize.sm} color={colors[tone]} />
      <Text size="label" color={tone} strong>
        {word}
      </Text>
    </View>
  );
}

function OneEvent({ event, timezone }: { event: Event; timezone: string }) {
  const by = event.source === 'auto' ? ' · automatic' : '';
  const mark = marks[event.type];
  return (
    <Card>
      {mark ? <EventMark {...mark} /> : null}
      <Text color={mark?.tone ?? 'text'}>{event.message}</Text>
      <Text size="label" color="textMuted">
        {`${whenText(timezone, event.at, new Date())}${by}`}
      </Text>
    </Card>
  );
}

function Activity(page: Page<{ events: Event[] }>) {
  // They have no id of their own, and several can be of the same moment.
  const rows = page.data.events.map((event, index) => ({ ...event, key: `${event.at} ${index}` }));
  return (
    <SearchList
      page={page}
      rows={rows}
      keyOf={({ key }) => key}
      filters={filters}
      textOf={({ message }) => message}
      what="activity"
      placeholder="Search order or word"
      renderItem={({ item }) => <OneEvent event={item} timezone={page.store.timezone} />}
      ifNone={{
        title: 'Nothing yet',
        message: 'Bookings, fulfilments and changes made in MarginKite are listed here.',
      }}
    />
  );
}

/** What was done lately, by people and by the service. */
export function ActivityScreen() {
  return (
    <StoreFrame title="Activity" parent="/automation" read={readActivity}>
      {(page) => <Activity {...page} />}
    </StoreFrame>
  );
}

const styles = StyleSheet.create({
  mark: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
