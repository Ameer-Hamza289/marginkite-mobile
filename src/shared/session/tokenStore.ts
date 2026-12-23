import { inOrder, secureItem } from './secureItem';

const item = secureItem('marginkite.session');

/** The session token, kept in the phone's Keychain or Keystore. */
export const tokenStore = {
  /** Null when nothing is saved, or the phone cannot read it: both mean "log in". */
  read: async () => (await item.read().catch(() => null)) || null,
  save: (token: string) => inOrder(() => item.save(token)),
  clear: () => inOrder(item.clear),
};
