import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';

import { type Me, useMe, useSession, useSwitchStore } from '@/features/auth';
import { questions } from '@/shared/ui';

import { type About, pageOf, readAbout } from './opened';
import { canBeTold, showWhileOpen, stopOnThisPhone } from './phone';
import { useRegistered } from './useChoice';

/** Opens the page a pressed notification is about, in the store it is about. */
function useOpenPressed(me: Me) {
  const router = useRouter();
  const switchStore = useSwitchStore();
  const pressed = Notifications.useLastNotificationResponse();

  /** Asked first: what is open can hold something half typed, and everything after it is that store's. */
  const goToStore = async (storeId: string) => {
    if (storeId === me.store?.id) return true;
    // It can be about a store that this person left, or have come before someone else logged in.
    const store = me.stores.find(({ id }) => id === storeId);
    if (!store) return false;
    const isSure = await questions.ask({
      title: `Open ${store.name}?`,
      text: `The notification is about ${store.name}. What you have not saved in ${me.store?.name ?? 'this store'} is lost.`,
      yes: 'Open',
    });
    if (isSure) await switchStore.mutateAsync(storeId);
    return isSure;
  };
  const open = useEffectEvent(async (about: About) => {
    if (await goToStore(about.storeId)) router.push(pageOf(about, new Date().getTime()));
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
  const queryClient = useQueryClient();
  useRegistered(me.user.id);
  useOpenPressed(me);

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

function WhileLoggedIn() {
  const me = useMe();
  return me.data ? <Listening me={me.data} /> : null;
}

/** The server also stops them at a logout, but it does not hear of one without a connection. */
function WhileLoggedOut() {
  useEffect(() => void stopOnThisPhone(), []);
  return null;
}

/** Belongs beside the pages. It shows nothing. */
export function NotificationListener() {
  const { state } = useSession();
  if (!canBeTold() || state.status === 'restoring') return null;
  return state.status === 'signedIn' ? <WhileLoggedIn /> : <WhileLoggedOut />;
}
