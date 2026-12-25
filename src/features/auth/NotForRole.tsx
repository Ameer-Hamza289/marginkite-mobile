import { useRouter } from 'expo-router';

import { EmptyState } from '@/shared/ui';

import type { Area } from './access';

/** What a role was refused, in the words of the person who tried to open it. */
export const areaInWords: Record<Area, string> = {
  figures: "the store's figures",
  orders: 'orders',
  stock: 'stock',
  stockChanges: 'changes to stock',
};

type Props = {
  storeName: string;
  /** What they tried to open, such as "the store's figures". */
  what: string;
};

/** A link, or a role that changed meanwhile, can lead to a screen that no tab offers. */
export function NotForRole({ storeName, what }: Props) {
  const router = useRouter();
  return (
    <EmptyState
      title="Not open to your role"
      message={`Your role cannot open ${what}. Ask the owner of ${storeName} if you need this.`}
      icon="lock-closed-outline"
      action={{ label: 'Go to Home', onPress: () => router.dismissTo('/') }}
    />
  );
}
