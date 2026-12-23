import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { fontSize, useColors } from '@/shared/theme';

import { Button } from './Button';
import { Card } from './Card';
import { ErrorText } from './ErrorText';
import { LoadingState } from './LoadingState';

type Props<T> = {
  title: string;
  query: { data?: T; error: Error | null; reload: () => unknown };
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
  const colors = useColors();
  const hasData = query.data !== undefined;

  return (
    <>
      {hasData && age ? (
        <Text
          style={[styles.small, { color: colors.textMuted }]}
        >{`Showing data from ${age}.`}</Text>
      ) : null}
      <ErrorText message={quiet && hasData ? undefined : query.error?.message} />
      <Button
        label="Try again"
        accessibilityLabel={`Try again: ${title}`}
        variant="secondary"
        onPress={() => void query.reload()}
      />
    </>
  );
}

/** One part of a screen that loads and fails on its own, keeping what it last showed. */
export function QueryCard<T>({ title, query, age, quiet, loadingHeight, children }: Props<T>) {
  const { data, error } = query;

  return (
    <Card title={title}>
      {data === undefined && !error ? (
        <View style={{ minHeight: loadingHeight }}>
          <LoadingState label={`Loading ${title}`} />
        </View>
      ) : null}
      {data === undefined ? null : children(data)}
      {error ? <Failure title={title} query={query} age={age} quiet={quiet} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  small: { fontSize: fontSize.label },
});
