import { useState } from 'react';

type Draft<Fields> = { fields: Fields; version: string };
const isSame = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other);

/**
 * What is typed over something that the server saves as a whole. Until something is typed the form follows
 * the server. After that a newer `version` there is not replaced before the person has been told.
 */
export function useDraft<Fields extends object>(saved: Fields, version: string) {
  const [draft, setDraft] = useState<Draft<Fields>>();
  const fields = draft?.fields ?? saved;

  const type = (part: Partial<Fields>) =>
    setDraft((before) => ({
      fields: { ...(before?.fields ?? saved), ...part },
      version: before?.version ?? version,
    }));
  return {
    fields,
    type,
    isFilledIn: !isSame(fields, saved),
    /** Someone else saved it since the first thing was typed. */
    isOvertaken: draft !== undefined && draft.version !== version,
    /** The person knows, and goes on with these. */
    goOnWith: (next: Fields) => setDraft({ fields: next, version }),
  };
}
