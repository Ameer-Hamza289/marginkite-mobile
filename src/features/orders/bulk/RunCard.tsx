import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';

import { spacing } from '@/shared/theme';
import { BottomBar, Button, Card, ListRow, Text, useAnnounce } from '@/shared/ui';

import { notStarted, type Result, type Run } from './run';
import { countOf } from './tasks';

type Props = { run: Run; onStop: () => void; onClose: () => void };

/** How far it is. The phone stays on, as it may break off the work when it goes to sleep. */
function Progress({ run, onStop }: Omit<Props, 'onClose'>) {
  useKeepAwake();
  const { task, orders, results, state } = run;
  const position = Math.min(results.length + 1, orders.length);
  const isStopping = state === 'stopping';

  return (
    <Card title={`${task.doing} ${position} of ${orders.length}`}>
      <Text color="textMuted">Keep the app open until this is done.</Text>
      <Button
        label={isStopping ? 'Stopping after this one' : 'Stop after this one'}
        variant="secondary"
        disabled={isStopping}
        onPress={onStop}
      />
    </Card>
  );
}

function Results({ title, tone, results }: { title: string; tone?: 'danger'; results: Result[] }) {
  const router = useRouter();
  if (!results.length) return null;
  return (
    <Card title={title} tone={tone}>
      {results.map(({ id, name, outcome }) => (
        <ListRow
          key={id}
          label={`${name}: ${outcome.text}`}
          onPress={() => router.push({ pathname: '/order/[id]', params: { id } })}
        />
      ))}
    </Card>
  );
}

const summaryOf = ({ task, orders, results }: Run) => {
  const good = results.filter(({ outcome }) => outcome.result === 'done').length;
  return `${task.finished}: ${good} of ${countOf(orders.length)}`;
};

function Summary({ run }: { run: Run }) {
  const left = notStarted(run);
  const summary = summaryOf(run);
  useAnnounce(summary);
  return (
    <>
      <Text size="heading" accessibilityRole="header">
        {summary}
      </Text>
      {left.length ? (
        <Card title={`Not started: ${countOf(left.length)}`}>
          <Text>{left.map(({ name }) => name).join(', ')}</Text>
          <Text color="textMuted">Nothing was done to these.</Text>
        </Card>
      ) : null}
    </>
  );
}

/** How a task is going, or went, for each of its orders. */
export function RunCard({ run, onStop, onClose }: Props) {
  const isOver = run.state === 'over';
  const of = (...kinds: string[]) =>
    run.results.filter((one) => kinds.includes(one.outcome.result));

  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        {isOver ? <Summary run={run} /> : <Progress run={run} onStop={onStop} />}
        <Results title="Check these orders" tone="danger" results={of('check')} />
        <Results title="Not done" tone="danger" results={of('not-done')} />
        <Results title={run.task.finished} results={of('done')} />
      </ScrollView>
      {isOver ? (
        <BottomBar>
          <Button label="Close" onPress={onClose} />
        </BottomBar>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingTop: 0, gap: spacing.md },
});
