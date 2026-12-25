import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Button } from './Button';
import { Card, type CardTone } from './Card';
import { ErrorText } from './ErrorText';
import type { IconName } from './Icon';
import { PlaceholderLines } from './Placeholder';
import { Text } from './Text';

type Props<T> = {
  title: string;
  tone?: CardTone;
  icon?: IconName;
  query: { data?: T; error: Error | null; isRefetching?: boolean; reload: () => unknown };
  /** When what is shown was made, in words. Shown once it can no longer be refreshed. */
  age?: string;
  /** The screen already says what is wrong (offline), so a card with data need not repeat it. */
  quiet?: boolean;
  /** About how tall the content will be, so that what is below does not jump when it comes. */
  loadingHeight?: number;
  children: (data: T) => ReactNode;
};

type FailureProps = Pick<Props<unknown>, 'title' | 'query' | 'age' | 'quiet'>;

/** What a card says when its last read failed: how old its data is, why, and a way to retry. */
function Failure({ title, query, age, quiet }: FailureProps) {
  const hasData = query.data !== undefined;

  return (
    <>
      {hasData && age ? (
        <Text size="label" color="textMuted">{`Showing data from ${age}.`}</Text>
      ) : null}
      <ErrorText message={quiet && hasData ? undefined : query.error?.message} />
      <Button
        label="Try again"
        accessibilityLabel={`Try again: ${title}`}
        variant="secondary"
        loading={query.isRefetching}
        onPress={() => void query.reload()}
      />
    </>
  );
}

/** One part of a screen that loads and fails on its own, keeping what it last showed. */
export function QueryCard<T>(props: Props<T>) {
  const { title, tone, icon, query, age, quiet, loadingHeight, children } = props;
  const { data, error } = query;

  return (
    <Card title={title} tone={tone} icon={icon}>
      {data === undefined && !error ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`Loading ${title}`}
          style={{ minHeight: loadingHeight }}
        >
          <PlaceholderLines figure lines={3} />
        </View>
      ) : null}
      {data === undefined ? null : children(data)}
      {error ? <Failure title={title} query={query} age={age} quiet={quiet} /> : null}
    </Card>
  );
}
