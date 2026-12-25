import { type Page, SearchList, StoreFrame } from '@/features/business';
import { whenText } from '@/shared/format';
import { Card, Text } from '@/shared/ui';

import { type Event, readActivity } from './api';

const needsLook = ({ type }: Event) => type === 'error' || type === 'review';

const filters = [
  { id: 'all', label: 'All', takes: () => true },
  { id: 'look', label: 'Needs a look', takes: needsLook },
  { id: 'auto', label: 'Automatic', takes: ({ source }: Event) => source === 'auto' },
];

function OneEvent({ event, timezone }: { event: Event; timezone: string }) {
  const by = event.source === 'auto' ? ' · automatic' : '';
  return (
    <Card>
      <Text color={event.type === 'error' ? 'danger' : 'text'}>{event.message}</Text>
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
