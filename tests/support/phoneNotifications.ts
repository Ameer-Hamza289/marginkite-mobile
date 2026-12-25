import { act } from '@testing-library/react-native';
import { useSyncExternalStore } from 'react';

import { config } from '@/shared/config';

type Permission = { granted: boolean; canAskAgain: boolean };
type Pressed = { notification: { request: { content: { data: unknown } } } };

const undecided: Permission = { granted: false, canAskAgain: true };
const listeners = new Set<() => void>();
const receivers = new Set<() => void>();
let pressed: Pressed | null = null;

const setPressed = (next: Pressed | null) => {
  pressed = next;
  for (const listener of listeners) listener();
};

/** Stands in for the phone's own part of notifications. */
export const phoneNotifications = {
  permission: undecided,
  /** What the person answers when the phone asks. */
  answer: { granted: true, canAskAgain: false } as Permission,
  timesAsked: 0,
  timesStopped: 0,
  /** Undefined for a phone that cannot get one. */
  address: 'ExponentPushToken[phone-1]' as string | undefined,
  /** Builds without a project cannot get notifications, as is the case in every other test. */
  allowInThisBuild: () => jest.replaceProperty(config, 'pushProjectId', 'project-1'),
  press: (data: unknown) =>
    act(() => setPressed({ notification: { request: { content: { data } } } })),
  receive: () =>
    act(() => {
      for (const receiver of receivers) receiver();
    }),
  reset() {
    this.permission = undecided;
    this.answer = { granted: true, canAskAgain: false };
    this.timesAsked = 0;
    this.timesStopped = 0;
    this.address = 'ExponentPushToken[phone-1]';
    pressed = null;
  },
};

export const notificationsMock = {
  AndroidImportance: { HIGH: 6 },
  setNotificationChannelAsync: jest.fn(async () => null),
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: async () => phoneNotifications.permission,
  requestPermissionsAsync: async () => {
    phoneNotifications.timesAsked += 1;
    phoneNotifications.permission = phoneNotifications.answer;
    return phoneNotifications.permission;
  },
  getExpoPushTokenAsync: async () => {
    if (!phoneNotifications.address) throw new Error('ERR_NOTIFICATIONS_NETWORK_ERROR');
    return { type: 'expo', data: phoneNotifications.address };
  },
  unregisterForNotificationsAsync: async () => {
    phoneNotifications.timesStopped += 1;
  },
  addNotificationReceivedListener: (receiver: () => void) => {
    receivers.add(receiver);
    return { remove: () => receivers.delete(receiver) };
  },
  clearLastNotificationResponseAsync: async () => setPressed(null),
  useLastNotificationResponse: () =>
    useSyncExternalStore(
      (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      () => pressed,
    ),
};
