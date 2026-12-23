import * as SecureStore from 'expo-secure-store';

// What is saved stays on this phone: it is not carried to another one by a backup.
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

// Writes run one after another, so a slow delete cannot remove what was saved after it.
let lastWrite: Promise<unknown> = Promise.resolve();

export function inOrder(write: () => Promise<void>): Promise<void> {
  const next = lastWrite.then(write, write);
  lastWrite = next.catch(() => {});
  return next;
}

/** One entry in the phone's Keychain or Keystore. Write to it only through `inOrder`. */
export const secureItem = (key: string) => ({
  read: () => SecureStore.getItemAsync(key, options),
  save: (value: string) => SecureStore.setItemAsync(key, value, options),
  /** If the entry cannot be deleted it is emptied instead. */
  clear: () =>
    SecureStore.deleteItemAsync(key, options).catch(() =>
      SecureStore.setItemAsync(key, '', options),
    ),
});
