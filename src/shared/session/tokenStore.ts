import * as SecureStore from 'expo-secure-store';

const KEY = 'marginkite.session';

// The token stays on this phone: it is not carried to another one by a backup.
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

// Writes run one after another, so a slow delete cannot remove the token saved after it.
let lastWrite: Promise<unknown> = Promise.resolve();

function inOrder(write: () => Promise<void>): Promise<void> {
  const next = lastWrite.then(write, write);
  lastWrite = next.catch(() => {});
  return next;
}

/** The session token, kept in the phone's Keychain or Keystore. */
export const tokenStore = {
  /** Null when nothing is saved, or the phone cannot read it: both mean "log in". */
  read: async () => (await SecureStore.getItemAsync(KEY, options).catch(() => null)) || null,
  save: (token: string) => inOrder(() => SecureStore.setItemAsync(KEY, token, options)),
  /** If the entry cannot be deleted it is emptied instead. */
  clear: () =>
    inOrder(() =>
      SecureStore.deleteItemAsync(KEY, options).catch(() =>
        SecureStore.setItemAsync(KEY, '', options),
      ),
    ),
};
