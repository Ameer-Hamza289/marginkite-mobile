import { useRouter } from 'expo-router';

import { LinkCard } from '@/shared/ui';

import { useSheetCouriers } from './useSheetCouriers';

/** The way to the load sheet, for stores whose courier has one. */
export function PickupCard() {
  const router = useRouter();
  if (!useSheetCouriers().length) return null;

  return (
    <LinkCard
      label="Load sheet for the rider"
      icon="clipboard-outline"
      onPress={() => router.push('/load-sheet')}
    />
  );
}
