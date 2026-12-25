import { useState } from 'react';

import { type Page, useStoreChange } from '@/features/business';
import { questions } from '@/shared/ui';

import {
  ACTIVITY,
  type Automation,
  AUTOMATION,
  saveSettings,
  type Settings,
  type SettingsSaved,
} from './api';
import { questionBeforeSaving } from './effects';
import { changesOf, type Fields, fieldsOf, type Problems, problemsOf } from './fields';
import { withStillWaiting } from './requests';
import { useCouriers } from './useCouriers';
import { useTyped } from './useTyped';

export type Form = {
  fields: Fields;
  problems: Problems;
  onChange: (part: Partial<Fields>) => void;
};

/** How far back to look and which tag counts also decide which orders the other pages list. */
/** What a store manager is told once what they saved waits for approval, wholly or in part. */
function sentText({ pendingApproval }: SettingsSaved, changes: Partial<Settings>) {
  if (!pendingApproval) return undefined;
  const waits = new Set(pendingApproval.changes.map(({ key }) => key));
  if (Object.keys(changes).every((key) => waits.has(key))) {
    return 'Sent for approval. Until then nothing changes.';
  }
  return 'Part of it is saved. The rest was sent for approval, and does not change until then.';
}

const CHANGED = [
  AUTOMATION,
  ACTIVITY,
  'follow-up-contacts',
  'courier-money',
  'orders',
  'order',
  'task-counts',
];

/** Saves, and goes back to the overview unless it waits for approval. Then `onWaiting` says so. */
const useSaving = (storeId: string, isFilledIn: boolean, onWaiting: (sent: string) => void) =>
  useStoreChange({
    storeId,
    stale: CHANGED,
    next: '/automation',
    isFilledIn,
    change: (token, changes: Partial<Settings>) =>
      saveSettings(token, changes).then((saved) => ({ saved, changes })),
    afterSaved: ({ saved, changes }) => {
      const sent = sentText(saved, changes);
      if (!sent) return 'go';
      onWaiting(sent);
      return 'stay';
    },
  });

export function useSettingsForm({ data, store }: Page<Automation>) {
  const { settings } = data;
  const needsApproval = store.role === 'manager';
  const couriers = useCouriers();
  const draft = useTyped(fieldsOf(settings));
  const { fields, isFilledIn } = draft;
  const [problems, setProblems] = useState<Problems>({});
  const [news, setNews] = useState<string>();
  const saving = useSaving(store.id, isFilledIn, (sent) => {
    draft.forget();
    setNews(sent);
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
    const typed = changesOf(fields, settings);
    const changes = needsApproval ? withStillWaiting(typed, data.approvals) : typed;
    const saver = { needsApproval, couriers };
    const question = questionBeforeSaving(settings, { ...settings, ...changes }, saver);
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
