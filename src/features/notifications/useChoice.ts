import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useToken } from '@/features/auth';
import { apiError, useOneAtATime } from '@/shared/api';
import { type NotificationChoice, notificationChoice } from '@/shared/session';

import { deviceApi } from './api';
import type { Kind } from './kinds';
import { addressOfPhone, askPermission, inTurn, type Permission, readPermission } from './phone';

const permissionKey = ['notification-permission'];
const choiceKey = (userId: string, permission?: Permission) => [
  'notification-choice',
  userId,
  permission,
];

const reachable = () =>
  addressOfPhone().catch(() => {
    throw apiError(
      'refused',
      'This phone could not be set up for notifications. Check your connection and try again.',
    );
  });

/** Has the server send these here, and keeps them for the next login on this phone. */
async function save(token: string, userId: string, kinds: string[]): Promise<NotificationChoice> {
  const address = await reachable();
  await deviceApi.save(token, address, kinds);
  const saved = { userId, kinds, address };
  // It counts already. A phone that cannot keep it only forgets the choice at the next login.
  await notificationChoice.save(saved).catch(() => undefined);
  return saved;
}

/** The server forgets a phone with each logout, and the phone's address can change: so it is told again. */
async function tellAgain(token: string, userId: string) {
  const { kinds = [] } = (await notificationChoice.read(userId)) ?? {};
  return kinds.length ? save(token, userId, kinds) : null;
}

/**
 * What the server confirmed that it sends to this phone. A failed try is made again when the app comes back
 * to the front, and so is one that waited for the phone's permission.
 */
export function useRegistered(userId: string) {
  const token = useToken();
  const permission = useQuery({ queryKey: permissionKey, queryFn: readPermission });
  const isAllowed = permission.data === 'allowed';
  const choice = useQuery({
    queryKey: choiceKey(userId, permission.data),
    queryFn: () => (isAllowed ? inTurn(() => tellAgain(token, userId)) : null),
    enabled: permission.data !== undefined,
    staleTime: Infinity,
  });
  return { permission, choice };
}

/** What this person is told about on this phone, and changing it. */
export function useChoice(userId: string) {
  const token = useToken();
  const queryClient = useQueryClient();
  const { permission, choice } = useRegistered(userId);
  const before = choice.data;
  const kinds = before?.kinds ?? [];

  const change = async (chosen: string[]) => {
    if (before && !chosen.length) {
      await deviceApi.forget(token, before.address);
      const none = { ...before, kinds: [] };
      await notificationChoice.save(none).catch(() => undefined);
      return none;
    }
    // The person sees by the page itself that the phone does not allow it.
    return (await askPermission()) === 'allowed' ? save(token, userId, chosen) : null;
  };
  const saving = useOneAtATime(async (chosen: string[]) => {
    try {
      const saved = await inTurn(() => change(chosen));
      if (saved) {
        queryClient.setQueryData(choiceKey(userId, 'allowed'), saved);
        queryClient.setQueryData(permissionKey, 'allowed');
      }
    } catch (error) {
      // It may have arrived all the same. This tells the server the choice before it once more.
      void queryClient.invalidateQueries({ queryKey: choiceKey(userId, 'allowed') });
      throw error;
    } finally {
      await queryClient.invalidateQueries({ queryKey: permissionKey });
    }
  });

  return {
    isLoading: permission.isPending || choice.isPending,
    isBlocked: permission.data === 'blocked',
    /** The server could not be told what this phone wants, so nothing may arrive. */
    failure: before === undefined ? choice.error : null,
    retry: () => void choice.refetch(),
    kinds,
    isSaving: saving.isPending,
    error: saving.error,
    change: (kind: Kind, isOn: boolean) => {
      const others = kinds.filter((one) => one !== kind);
      saving.run(isOn ? [...others, kind] : others);
    },
  };
}
