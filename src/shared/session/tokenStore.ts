import * as SecureStore from 'expo-secure-store';

const KEY = 'marginkite.session';

/** The session token, kept in the phone's Keychain or Keystore. */
export const tokenStore = {
  /** Null when nothing is saved, or the phone cannot read it: both mean "log in". */
  read: () => SecureStore.getItemAsync(KEY).catch(() => null),
  save: (token: string) => SecureStore.setItemAsync(KEY, token),
  clear: () => SecureStore.deleteItemAsync(KEY),
};
