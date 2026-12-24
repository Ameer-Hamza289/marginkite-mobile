import { useRouter } from 'expo-router';

import { Button } from '@/shared/ui';

import type { Stage } from '../rules';
import { progressOf, useRun } from './run';
import { tasksFor } from './tasks';

type Props = {
  storeId: string;
  stage: Stage;
  /** Only the orders that match are offered. */
  search: string;
  count: number;
};

/** The way to doing something to several orders, and back to how that is going or went. */
export function ChooseSeveral({ storeId, stage, search, count }: Props) {
  const router = useRouter();
  const run = useRun(storeId);
  const isPossible = count > 1 && tasksFor(stage).length > 0;
  if (!run && !isPossible) return null;

  const label = run?.state === 'over' ? 'See how it went' : run && progressOf(run);
  return (
    <Button
      label={label ?? 'Choose several'}
      variant="quiet"
      onPress={() => router.push({ pathname: '/several-orders', params: { stage, search } })}
    />
  );
}
