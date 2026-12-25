import { useState } from 'react';

import { type Page, useStoreChange } from '@/features/business';
import { questions } from '@/shared/ui';

import { ACTIVITY, type Automation, AUTOMATION, saveSettings, type Settings } from './api';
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
const CHANGED = [
  AUTOMATION,
  ACTIVITY,
  'follow-up-contacts',
  'courier-money',
  'orders',
  'order',
  'task-counts',
];

export function useSettingsForm({ data, store }: Page<Automation>) {
  const { settings } = data;
  const needsApproval = store.role === 'manager';
  const couriers = useCouriers();
  const draft = useTyped(fieldsOf(settings));
  const { fields, isFilledIn } = draft;
  const [problems, setProblems] = useState<Problems>({});
  const [news, setNews] = useState<string>();
  const saving = useStoreChange({
    storeId: store.id,
    stale: CHANGED,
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
    const typed = changesOf(fields, settings);
    const changes = needsApproval ? withStillWaiting(typed, data.approvals) : typed;
    const question = questionBeforeSaving(
      settings,
      { ...settings, ...changes },
      {
        needsApproval,
        couriers,
      },
    );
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
