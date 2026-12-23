import { z } from 'zod';

import { inOrder, secureItem } from './secureItem';

const item = secureItem('marginkite.unfinished-logouts');
const tokenList = z.array(z.string());

/** Phones may refuse to save long texts. Nobody logs out this often without a connection. */
const MOST_KEPT = 10;

async function readList(): Promise<string[]> {
  // A failed read is not an empty list: saving over it would lose the logouts that wait there.
  const saved = await item.read();
  try {
    return tokenList.parse(JSON.parse(saved || '[]'));
  } catch {
    return [];
  }
}

const change = (edit: (tokens: string[]) => string[]) =>
  inOrder(async () => {
    const tokens = edit(await readList());
    await (tokens.length ? item.save(JSON.stringify(tokens)) : item.clear());
  });

/** Sessions this phone has left, but that the server may still accept. */
export const unfinishedLogouts = {
  read: () => readList().catch(() => []),
  add: (token: string) => change((tokens) => [...tokens, token].slice(-MOST_KEPT)),
  remove: (token: string) => change((tokens) => tokens.filter((kept) => kept !== token)),
};
