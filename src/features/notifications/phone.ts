import { AndroidImportance } from 'expo-notifications';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { config } from '@/shared/config';

/** Everything the app asks of the phone itself about notifications. */

/** `ask`: the phone can still show its question. `blocked`: only the phone's own settings can change it. */
export type Permission = 'allowed' | 'ask' | 'blocked';

/** Browsers are left out, and so is a build that was not given an Expo project. */
export const canBeTold = () => Platform.OS !== 'web' && config.pushProjectId !== '';

// Setting this phone up, changing what it wants and stopping it run one after another: an earlier one that
// is slow must not undo a later one.
let last: Promise<unknown> = Promise.resolve();

export function inTurn<T>(task: () => Promise<T>): Promise<T> {
  const next = last.then(task, task);
  last = next.catch(() => undefined);
  return next;
}

/** The phone itself takes nothing anymore, until an address is asked for again. */
export const stopOnThisPhone = () =>
  inTurn(() => Notifications.unregisterForNotificationsAsync()).catch(() => undefined);

const CHANNEL = 'default';
const MOST_WAIT_MS = 20_000;

const meaningOf = ({ granted, canAskAgain }: { granted: boolean; canAskAgain: boolean }) => {
  if (granted) return 'allowed';
  return canAskAgain ? 'ask' : 'blocked';
};

/** The server names this channel in every message. Android shows nothing, and asks nothing, without it. */
async function makeChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Store news',
    importance: AndroidImportance.HIGH,
  });
}

export const readPermission = async (): Promise<Permission> =>
  meaningOf(await Notifications.getPermissionsAsync());

export async function askPermission(): Promise<Permission> {
  await makeChannel();
  const now = await readPermission();
  return now === 'ask' ? meaningOf(await Notifications.requestPermissionsAsync()) : now;
}

/** Where notifications for this phone are sent. It can change, such as when the app is installed again. */
export async function addressOfPhone(): Promise<string> {
  await makeChannel();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLong = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('No answer about notifications')), MOST_WAIT_MS);
  });
  const asked = Notifications.getExpoPushTokenAsync({ projectId: config.pushProjectId });
  try {
    return (await Promise.race([asked, tooLong])).data;
  } finally {
    clearTimeout(timer);
  }
}

export const openPhoneSettings = () => void Linking.openSettings().catch(() => undefined);

/** Shows them also while the app is open, without a sound. */
export const showWhileOpen = () =>
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
