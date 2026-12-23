import { useRouter } from 'expo-router';

import { iconSize, spacing, touchTarget, useColors } from '@/shared/theme';
import { Icon, ListRow, Pill } from '@/shared/ui';

import type { TaskCounts } from './schemas';

const tasks = [
  { stage: 'to_confirm', label: 'To confirm', tone: 'brand' },
  { stage: 'to_book', label: 'Ready to book', tone: 'brand' },
  { stage: 'flagged', label: 'Needs attention', tone: 'danger' },
] as const;

export const taskListHeight = tasks.length * touchTarget + (tasks.length - 1) * spacing.sm;

export function TaskList({ counts }: { counts: TaskCounts }) {
  const router = useRouter();
  const colors = useColors();

  return tasks.map(({ stage, label, tone }) => (
    <ListRow
      key={stage}
      label={label}
      accessibilityLabel={`${label}: ${counts[stage]}`}
      after={
        <>
          <Pill text={String(counts[stage])} tone={counts[stage] ? tone : 'neutral'} />
          <Icon name="chevron-forward" size={iconSize.sm} color={colors.textMuted} />
        </>
      }
      onPress={() =>
        router.push({ pathname: '/orders', params: { stage, task: String(Date.now()) } })
      }
    />
  ));
}
