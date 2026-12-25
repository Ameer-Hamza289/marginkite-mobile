import { useState } from 'react';

import { type Page, useStoreChange } from '@/features/business';
import { questions } from '@/shared/ui';

import {
  ACTIVITY,
  APPROVALS,
  type Automation,
  AUTOMATION,
  saveSettings,
  type Settings,
  type SettingsSaved,
} from './api';
import { questionBeforeSaving } from './effects';
import { changesOf, type Fields, fieldsOf, type Problems, problemsOf } from './fields';
import { withStillWaiting } from './requests';
import type { ApprovalsRead } from './useApprovals';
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
  APPROVALS,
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

/** Said when a store manager's save could replace what they still wait for, which could not be read. */
const UNCHECKED =
  'Nothing was saved, as the app could not check the changes still waiting for approval.';

export function useSettingsForm({ data, store }: Page<Automation>, approvals: ApprovalsRead) {
  const { settings } = data;
  const needsApproval = store.role === 'manager';
  const couriers = useCouriers();
  const draft = useTyped(fieldsOf(settings));
  const { fields, isFilledIn } = draft;
  const [problems, setProblems] = useState<Problems>({});
  const [news, setNews] = useState<string>();
  const [isStopped, setStopped] = useState(false);
  // Once they are read, nothing stands in the way any more.
  const isUnchecked = isStopped && !approvals.known;
  const saving = useSaving(store.id, isFilledIn, (sent) => {
    draft.forget();
    setNews(sent);
  });

  const save = async () => {
    const found = problemsOf(fields, settings);
    setProblems(found);
    setNews(undefined);
    setStopped(false);
    if (Object.keys(found).length) return setNews('Not saved yet. Correct what is marked.');
    if (draft.isOvertaken) {
      draft.goOn();
      return setNews('Someone else changed this meanwhile. Save again to replace it with yours.');
    }
    // A store manager's request replaces the one before it, so what still waits in that one is asked again.
    const stillWaiting = needsApproval ? approvals.known?.approvals : [];
    if (!stillWaiting) return setStopped(true);
    const changes = withStillWaiting(changesOf(fields, settings), stillWaiting);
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
  return {
    form,
    save,
    isFilledIn,
    isPending: saving.isPending,
    message: news ?? (isUnchecked ? UNCHECKED : saving.problem),
    /** Reads the approvals again, offered once a store manager's save was stopped for want of them. */
    readApprovals: isUnchecked ? approvals.reload : undefined,
    isReadingApprovals: approvals.isFetching,
  };
}
