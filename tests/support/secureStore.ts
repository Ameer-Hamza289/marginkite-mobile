/** Stands in for the phone's encrypted storage. */
export const savedItems = new Map<string, string>();

export const secureStoreMock = {
  getItemAsync: async (key: string) => savedItems.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void savedItems.set(key, value),
  deleteItemAsync: async (key: string) => void savedItems.delete(key),
};
