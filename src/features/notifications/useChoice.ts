import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useToken } from '@/features/auth';
import { apiError, useOneAtATime } from '@/shared/api';
import { type NotificationChoice, notificationChoice } from '@/shared/session';

import { deviceApi } from './api';
import type { Kind } from './kinds';
import { addressOfPhone, askPermission, readPermission } from './phone';

const permissionKey = ['notification-permission'];

const reachable = () =>
  addressOfPhone().catch(() => {
    throw apiError(
      'refused',
      'This phone could not be set up for notifications. Check your connection and try again.',
    );
  });

/** Asks the phone, when it still can, and tells the server what to send here. */
async function tellServer(token: string, userId: string, kinds: string[]) {
  // The person sees by the page itself that the phone does not allow it.
  if ((await askPermission()) !== 'allowed') return null;
  const address = await reachable();
  await deviceApi.save(token, address, kinds);
  return { userId, kinds, address };
}

/** What this person is told about on this phone, and changing it. */
export function useChoice(userId: string) {
  const token = useToken();
  const queryClient = useQueryClient();
  const choiceKey = ['notification-choice', userId];
  const permission = useQuery({ queryKey: permissionKey, queryFn: readPermission });
  const choice = useQuery({
    queryKey: choiceKey,
    queryFn: () => notificationChoice.read(userId),
    staleTime: Infinity,
  });
  const before = choice.data;
  const kinds = permission.data === 'allowed' && before ? before.kinds : [];

  const saving = useOneAtATime(async (chosen: string[]) => {
    const saved: NotificationChoice | null =
      before && !chosen.length
        ? await deviceApi.forget(token, before.address).then(() => ({ ...before, kinds: [] }))
        : await tellServer(token, userId, chosen);
    if (saved) {
      queryClient.setQueryData(choiceKey, saved);
      // It counts already. A phone that cannot save it only shows the switches wrongly next time.
      await notificationChoice.save(saved).catch(() => undefined);
    }
    await queryClient.invalidateQueries({ queryKey: permissionKey });
  });

  return {
    isLoading: permission.isPending || choice.isPending,
    isBlocked: permission.data === 'blocked',
    kinds,
    isSaving: saving.isPending,
    error: saving.error,
    change: (kind: Kind, isOn: boolean) => {
      const others = kinds.filter((one) => one !== kind);
      saving.run(isOn ? [...others, kind] : others);
    },
  };
}
