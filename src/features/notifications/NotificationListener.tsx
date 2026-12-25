import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';

import { type Me, useMe, useSwitchStore, useToken } from '@/features/auth';
import { notificationChoice } from '@/shared/session';

import { deviceApi } from './api';
import { type About, pageOf, readAbout } from './opened';
import { addressOfPhone, canBeTold, readPermission, showWhileOpen } from './phone';

/** Each login has to say again what this phone wants, and the phone's address can have changed. */
async function register(token: string, userId: string) {
  const choice = await notificationChoice.read(userId);
  if (!choice?.kinds.length || (await readPermission()) !== 'allowed') return;
  const address = await addressOfPhone();
  await deviceApi.save(token, address, choice.kinds);
  await notificationChoice.save({ ...choice, address });
}

/** Opens the page a pressed notification is about, in the store it is about. */
function useOpenPressed(me: Me) {
  const router = useRouter();
  const switchStore = useSwitchStore();
  const pressed = Notifications.useLastNotificationResponse();

  const open = useEffectEvent(async (about: About) => {
    if (about.storeId !== me.store?.id) {
      // It can be about a store that this person left, or have come before someone else logged in.
      if (!me.stores.some(({ id }) => id === about.storeId)) return;
      await switchStore.mutateAsync(about.storeId);
    }
    router.push(pageOf(about, new Date().getTime()));
  });
  useEffect(() => {
    if (!pressed) return;
    // Otherwise it would open once more the next time the app starts.
    void Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
    const about = readAbout(pressed.notification.request.content.data);
    // Without a connection the store stays as it was. The app is open, and shows that by itself.
    if (about) open(about).catch(() => undefined);
  }, [pressed]);
}

function Listening({ me }: { me: Me }) {
  const token = useToken();
  const queryClient = useQueryClient();
  const userId = me.user.id;
  useOpenPressed(me);

  useEffect(() => {
    // Tried again at the next start. Nobody asked for it just now, so there is nothing to say.
    register(token, userId).catch(() => undefined);
  }, [token, userId]);
  useEffect(() => {
    showWhileOpen();
    const listening = Notifications.addNotificationReceivedListener(() => {
      // The lists should show what the notification just told.
      for (const name of ['orders', 'task-counts', 'automation']) {
        void queryClient.invalidateQueries({ queryKey: [name] });
      }
    });
    return () => listening.remove();
  }, [queryClient]);
  return null;
}

/** Belongs beside the pages, for as long as someone is logged in. It shows nothing. */
export function NotificationListener() {
  const me = useMe();
  return canBeTold() && me.data ? <Listening me={me.data} /> : null;
}
