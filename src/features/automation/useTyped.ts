import { useState } from 'react';

import { type Fields, isSame } from './fields';

type Typed = {
  part: Partial<Fields>;
  /** What the server had for these when each was first changed. */
  before: Partial<Fields>;
};

const names = (part: Partial<Fields>) => Object.keys(part) as (keyof Fields)[];

/** What was changed in the form. Everything else goes on following the server, so it is never set back. */
export function useTyped(saved: Fields) {
  const [{ part, before }, setTyped] = useState<Typed>({ part: {}, before: {} });

  const knownNow = (all: Partial<Fields>): Partial<Fields> =>
    Object.fromEntries(names(all).map((name) => [name, saved[name]]));
  const type = (next: Partial<Fields>) =>
    setTyped((typed) => ({
      part: { ...typed.part, ...next },
      before: { ...knownNow(next), ...typed.before },
    }));
  return {
    fields: { ...saved, ...part },
    type,
    isFilledIn: names(part).some((name) => !isSame(part[name], saved[name])),
    /** Someone else changed one of the same settings. */
    isOvertaken: names(part).some((name) => !isSame(before[name], saved[name])),
    /** The person knows, and goes on. */
    goOn: () => setTyped({ part, before: knownNow(part) }),
    /** Follows the server again in everything, such as once what was typed was sent for approval. */
    forget: () => setTyped({ part: {}, before: {} }),
  };
}
