import { useState } from 'react';

import { type Page, useStoreChange } from '@/features/business';
import { type Question, questions } from '@/shared/ui';

import { ACTIVITY, type Automation, AUTOMATION, saveSettings, type Settings } from './api';
import { changesOf, type Fields, fieldsOf, type Problems, problemsOf } from './fields';
import { useTyped } from './useTyped';

/** Switching these on has MarginKite act on orders by itself. */
export function questionBeforeSaving(changes: Partial<Settings>, fields: Fields): Question | null {
  const effects = [];
  if (changes.autoBook) {
    const told = fields.notifyCustomer ? ', and the customer is told' : '';
    effects.push(
      `Every few minutes, orders tagged ${fields.confirmTag.trim()} that have no parcel yet are booked with your courier and fulfilled${told}. Orders with a problem in the city or phone are skipped and marked for you.`,
    );
  }
  if (changes.autoFulfillExternal) {
    effects.push(
      "Orders already booked in a courier's own app, and tagged with its name, are fulfilled in Shopify with their tracking number. Orders that were booked twice are skipped.",
    );
  }
  if (!effects.length) return null;
  return { title: 'Switch this on?', text: effects.join('\n\n'), yes: 'Switch on' };
}

export type Form = {
  fields: Fields;
  problems: Problems;
  onChange: (part: Partial<Fields>) => void;
};

export function useSettingsForm({ data, store }: Page<Automation>) {
  const { settings } = data;
  const draft = useTyped(fieldsOf(settings));
  const { fields, isFilledIn } = draft;
  const [problems, setProblems] = useState<Problems>({});
  const [news, setNews] = useState<string>();
  const saving = useStoreChange({
    storeId: store.id,
    stale: [AUTOMATION, ACTIVITY, 'follow-up-contacts', 'courier-money'],
    next: '/automation',
    isFilledIn,
    change: (token, changes: Partial<Settings>) => saveSettings(token, changes),
  });

  const save = async () => {
    const found = problemsOf(fields, settings);
    setProblems(found);
    setNews(undefined);
    if (Object.keys(found).length) return setNews('Not saved yet. Correct what is marked.');
    if (draft.isOvertaken) {
      draft.goOn();
      return setNews('Someone else changed this meanwhile. Save again to replace it with yours.');
    }
    const changes = changesOf(fields, settings);
    const question = questionBeforeSaving(changes, fields);
    if (!question || (await questions.ask(question))) saving.run(changes);
  };
  const onChange = (part: Partial<Fields>) => {
    draft.type(part);
    setProblems({});
    setNews(undefined);
  };
  const form: Form = { fields, problems, onChange };
  return { form, save, isFilledIn, isPending: saving.isPending, message: news ?? saving.problem };
}
