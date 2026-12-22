import { Text } from 'react-native';

import { fontSize, useColors } from '@/shared/theme';
import { QueryCard } from '@/shared/ui';

import type { useTaskCounts, useToday } from './queries';
import { TaskList } from './TaskList';

type Props = { today: ReturnType<typeof useToday>; tasks: ReturnType<typeof useTaskCounts> };

/**
 * Without Shopify the server counts the orders of its sample store and does not say so. The counts are
 * therefore shown only once the dashboard has said whose orders they are.
 */
export function WaitingCard({ today, tasks }: Props) {
  const colors = useColors();
  const shopify = today.data?.connections.shopify.status;
  const query = {
    data: shopify && tasks.data ? { shopify, counts: tasks.data.counts } : undefined,
    error: tasks.error ?? today.error,
    refetch: () => Promise.all([today.refetch(), tasks.refetch()]),
  };

  return (
    <QueryCard title="Waiting for you" query={query}>
      {(data) =>
        data.shopify === 'demo' ? (
          <Text style={{ fontSize: fontSize.body, color: colors.text }}>
            Connect Shopify on the web dashboard to see your tasks.
          </Text>
        ) : (
          <TaskList counts={data.counts} />
        )
      }
    </QueryCard>
  );
}
