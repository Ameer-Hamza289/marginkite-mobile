import { useRouter } from 'expo-router';

import { Button } from '@/shared/ui';

import type { OrderRow } from '../schemas';
import { parcelsInWords, stuckByCourier } from './stuck';

/** The way to asking about all stuck parcels in one go. A single one is asked about from its order. */
export function FollowUpAll({ rows }: { rows: OrderRow[] }) {
  const router = useRouter();
  const count = stuckByCourier(rows).reduce((sum, { parcels }) => sum + parcels.length, 0);
  if (count < 2) return null;

  return (
    <Button
      label={`Follow up on ${parcelsInWords(count)}`}
      icon="time-outline"
      variant="secondary"
      onPress={() => router.push('/follow-ups')}
    />
  );
}
