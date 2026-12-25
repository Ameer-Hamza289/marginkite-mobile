import { useRouter } from 'expo-router';

import { money } from '@/shared/format';
import { Card, DetailRow, ShortList } from '@/shared/ui';

import type { Entry } from './api';
import { detailsOf, idToOpen } from './words';

const SHOWN_AT_FIRST = 8;

/** The expenses of a month, each leading to where it can be changed. */
export function EntryList({ entries, currency }: { entries: Entry[]; currency: string }) {
  const router = useRouter();
  if (!entries.length) return null;
  return (
    <Card title="Expenses" icon="receipt-outline">
      <ShortList items={entries} first={SHOWN_AT_FIRST}>
        {(entry) => {
          const id = idToOpen(entry);
          return (
            <DetailRow
              key={entry.id}
              title={entry.item}
              details={detailsOf(entry)}
              value={money(entry.amount, currency)}
              onPress={
                id ? () => router.push({ pathname: '/expenses/[id]', params: { id } }) : undefined
              }
            />
          );
        }}
      </ShortList>
    </Card>
  );
}
