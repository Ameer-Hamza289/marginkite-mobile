import type { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import { fontSize, useColors } from '@/shared/theme';

import { Button } from './Button';
import { Card } from './Card';
import { ErrorText } from './ErrorText';
import { LoadingState } from './LoadingState';

type Props<T> = {
  title: string;
  query: { data?: T; error: Error | null; refetch: () => unknown };
  children: (data: T) => ReactNode;
};

/** One part of a screen that loads and fails on its own, keeping what it last showed. */
export function QueryCard<T>({ title, query, children }: Props<T>) {
  const colors = useColors();
  const { data, error } = query;

  return (
    <Card>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.textMuted }]}>
        {title}
      </Text>
      {data === undefined && !error ? <LoadingState label={`Loading ${title}`} /> : null}
      {data === undefined ? null : children(data)}
      <ErrorText message={error?.message} />
      {error ? (
        <Button label="Try again" variant="secondary" onPress={() => void query.refetch()} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.label, fontWeight: '600' },
});
