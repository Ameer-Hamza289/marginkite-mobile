import { useState } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import { money } from '@/shared/format';
import { spacing } from '@/shared/theme';
import { BottomBar, Button, ButtonRow, Text, TickRow } from '@/shared/ui';

import { warningsOf } from '../rules';
import type { OrderRow } from '../schemas';
import type { Task } from './tasks';

// It takes a few seconds for each, with the app open all the while.
const MOST_ORDERS = 50;

type Props = {
  rows: OrderRow[];
  tasks: Task[];
  currency: string;
  /** The list is the latest, so nothing is done to an order that has moved on. */
  ready: boolean;
  starting: boolean;
  onStart: (task: Task, rows: OrderRow[]) => void;
};

const joined = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ');

function useTicked(rows: OrderRow[]) {
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const toggle = (gid: string) =>
    setTicked((before) => {
      const next = new Set(before);
      if (!next.delete(gid)) next.add(gid);
      return next;
    });
  // An order that has left the stage is no longer among the rows, and so not ticked either.
  const chosen = rows.filter(({ gid }) => ticked.has(gid));
  const toggleAll = () =>
    setTicked(new Set(chosen.length ? [] : rows.slice(0, MOST_ORDERS).map(({ gid }) => gid)));
  return { chosen, isTicked: (gid: string) => ticked.has(gid), toggle, toggleAll };
}

function StartBar({
  chosen,
  tasks,
  ready,
  starting,
  onStart,
}: Omit<Props, 'rows' | 'currency'> & { chosen: OrderRow[] }) {
  const count = chosen.length;
  const isTooMany = count > MOST_ORDERS;
  return (
    <BottomBar>
      {isTooMany ? (
        <Text style={styles.note}>{`Choose ${MOST_ORDERS} orders at most.`}</Text>
      ) : null}
      <ButtonRow>
        {tasks.map((task, index) => (
          <Button
            key={task.id}
            label={count ? `${task.verb} ${count}` : task.verb}
            variant={index === 0 ? 'primary' : 'secondary'}
            disabled={!ready || starting || !count || isTooMany}
            onPress={() => onStart(task, chosen)}
          />
        ))}
      </ButtonRow>
    </BottomBar>
  );
}

/** The orders of one stage, to tick the ones something is done to. Nothing is ticked beforehand. */
export function PickOrders({ rows, currency, ...bar }: Props) {
  const { chosen, isTicked, toggle, toggleAll } = useTicked(rows);
  const tickAll = rows.length > MOST_ORDERS ? `Tick the first ${MOST_ORDERS}` : 'Tick all';

  return (
    <>
      <FlatList
        data={rows}
        keyExtractor={({ gid }) => gid}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          rows.length ? (
            <Button
              label={chosen.length ? 'Untick all' : tickAll}
              variant="quiet"
              onPress={toggleAll}
            />
          ) : undefined
        }
        ListEmptyComponent={<Text color="textMuted">No orders here</Text>}
        renderItem={({ item }) => (
          <TickRow
            title={joined(item.name, item.customer)}
            details={joined(item.city, item.payment, item.items)}
            warning={warningsOf(item).join(', ')}
            value={money(item.total, currency)}
            ticked={isTicked(item.gid)}
            onToggle={() => toggle(item.gid)}
          />
        )}
      />
      {rows.length ? <StartBar chosen={chosen} {...bar} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, paddingTop: 0, gap: spacing.sm },
  note: { paddingBottom: spacing.sm },
});
