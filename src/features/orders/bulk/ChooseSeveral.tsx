import { useRouter } from 'expo-router';

import { Button } from '@/shared/ui';

import type { Stage } from '../rules';
import { tasksFor } from './tasks';

/** The way to doing something to several orders, for a stage where that is possible. */
export function ChooseSeveral({ stage, count }: { stage: Stage; count: number }) {
  const router = useRouter();
  if (count < 2 || !tasksFor(stage).length) return null;
  return (
    <Button
      label="Choose several"
      variant="quiet"
      onPress={() => router.push({ pathname: '/several-orders', params: { stage } })}
    />
  );
}
