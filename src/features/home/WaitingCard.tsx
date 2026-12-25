import { QueryCard, Text } from '@/shared/ui';

import type { useTaskCounts, useToday } from './queries';
import { TaskList, taskListHeight } from './TaskList';

type Props = {
  today: ReturnType<typeof useToday>;
  tasks: ReturnType<typeof useTaskCounts>;
  sample: boolean;
  age?: string;
  quiet: boolean;
  /** It is what Home is about, for whoever sees no figures. */
  isMain: boolean;
};

export function WaitingCard({ today, tasks, sample, age, quiet, isMain }: Props) {
  const query = {
    data: sample ? ('sample' as const) : tasks.data?.counts,
    // Until the dashboard says whose orders these are there is nothing to count, so its failure shows.
    error: sample ? null : (tasks.error ?? (tasks.data ? null : today.error)),
    reload: () => Promise.all([today.reload(), tasks.reload()]),
  };

  return (
    <QueryCard
      title="Waiting for you"
      tone={isMain ? 'ink' : undefined}
      query={query}
      age={age}
      quiet={quiet}
      loadingHeight={taskListHeight}
    >
      {(data) =>
        data === 'sample' ? (
          <Text>Connect Shopify on the web dashboard to see your tasks.</Text>
        ) : (
          <TaskList counts={data} />
        )
      }
    </QueryCard>
  );
}
