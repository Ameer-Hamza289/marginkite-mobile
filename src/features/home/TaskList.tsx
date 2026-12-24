import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { iconSize, radius, spacing, useColors } from '@/shared/theme';
import { Icon, Text, usePressFeedback } from '@/shared/ui';

import type { TaskCounts } from './schemas';

const tasks = [
  { stage: 'to_confirm', label: 'To confirm', icon: 'call-outline' },
  { stage: 'to_book', label: 'Ready to book', icon: 'cube-outline' },
  { stage: 'flagged', label: 'Needs attention', icon: 'alert-circle-outline' },
] as const;

type Task = (typeof tasks)[number];

export const taskListHeight = 132;

function TaskTile({ task, count }: { task: Task; count: number }) {
  const router = useRouter();
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  const { android_ripple, pressedStyle } = usePressFeedback();
  const urgent = task.stage === 'flagged' && count > 0;
  const { fill, accent } = urgent
    ? { fill: colors.dangerSoft, accent: colors.danger }
    : { fill: colors.background, accent: count ? colors.brand : colors.textMuted };
  const open = () =>
    router.push({ pathname: '/orders', params: { stage: task.stage, task: String(Date.now()) } });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${task.label}: ${count}`}
      onPress={open}
      android_ripple={android_ripple}
      style={({ pressed }) => [
        styles.tile,
        // Side by side, or below each other when the words need the width.
        { backgroundColor: fill, flexBasis: 84 * fontScale },
        pressedStyle(pressed),
      ]}
    >
      <Icon name={task.icon} size={iconSize.md} color={accent} />
      <View>
        <Text size="title" color={count ? 'text' : 'textMuted'}>
          {count}
        </Text>
        <Text size="label" color={urgent ? 'text' : 'textMuted'}>
          {task.label}
        </Text>
      </View>
    </Pressable>
  );
}

export function TaskList({ counts }: { counts: TaskCounts }) {
  return (
    <View style={styles.tiles}>
      {tasks.map((task) => (
        <TaskTile key={task.stage} task={task} count={counts[task.stage]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    flexGrow: 1,
    minHeight: taskListHeight,
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
});
