import { useRouter } from 'expo-router';

import { Button } from '@/shared/ui';

import type { TaskCounts } from './schemas';

const tasks = [
  { stage: 'to_confirm', label: 'To confirm' },
  { stage: 'to_book', label: 'Ready to book' },
  { stage: 'flagged', label: 'Needs attention' },
] as const;

export function TaskList({ counts }: { counts: TaskCounts }) {
  const router = useRouter();

  return tasks.map(({ stage, label }) => (
    <Button
      key={stage}
      label={`${label}: ${counts[stage]}`}
      variant="secondary"
      onPress={() =>
        router.push({ pathname: '/orders', params: { stage, task: String(Date.now()) } })
      }
    />
  ));
}
