/** Stands in for the phone's encrypted storage. */
export const savedItems = new Map<string, string>();

type Operation = 'get' | 'set' | 'delete';
/** Operations that should fail, as a locked or broken Keychain does. */
export const brokenOperations = new Set<Operation>();

function check(operation: Operation) {
  if (brokenOperations.has(operation)) throw new Error(`Keychain ${operation} failed`);
}

export const secureStoreMock = {
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: async (key: string) => {
    check('get');
    return savedItems.get(key) ?? null;
  },
  setItemAsync: async (key: string, value: string) => {
    check('set');
    savedItems.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    check('delete');
    savedItems.delete(key);
  },
};
