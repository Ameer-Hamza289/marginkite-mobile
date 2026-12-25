import { useState } from 'react';

import { type Page, useSendOnce, useStoreChange } from '@/features/business';

import {
  aboutExpenses,
  addExpense,
  deleteExpense,
  type Expense,
  type Expenses,
  saveExpense,
  type Scope,
  stopExpense,
} from './api';
import {
  bodyOf,
  emptyFields,
  type Fields,
  fieldsOf,
  isSame,
  type Problems,
  problemsOf,
} from './fields';

import { firstDayToChange } from './words';

type Action = 'save' | 'stop' | 'delete';
type Input = { page: Page<Expenses>; today: string; expense?: Expense };

/** One hook for everything the page can send, so that leaving after one does not ask about another. */
function useSend({ page, expense }: Input, fields: Fields, scope: Scope, isFilledIn: boolean) {
  const once = useSendOnce();
  const send: Record<Action, (token: string) => Promise<unknown>> = {
    save: (token) => {
      const body = bodyOf(fields);
      if (!expense) return once(body, (requestId) => addExpense(token, body, requestId));
      const change = { ...body, scope };
      return once(change, (requestId) => saveExpense(token, expense.id, change, requestId));
    },
    stop: (token) => stopExpense(token, expense!.id),
    delete: (token) => deleteExpense(token, expense!.id),
  };
  return useStoreChange({
    storeId: page.store.id,
    change: (token, action: Action) => send[action](token),
    stale: aboutExpenses,
    next: '/expenses',
    ifUnclear: 'Go back to the list to see whether it was.',
    isFilledIn,
  });
}

type Versions = { saved?: Fields; known: Fields; fields: Fields; firstDay?: string };

/** What became of the expense since the person last looked: nothing, their own save, or a change to tell. */
function changedMeanwhile({ saved, known, fields, firstDay }: Versions) {
  if (!saved || isSame(saved, known)) return undefined;
  // Its answer was lost, but the server has what was typed, so there is nothing left to send.
  if (isSame(saved, fields)) return 'saved';
  // It may have been split into two by now, of which this is the past.
  if (firstDay) return 'This expense was changed meanwhile. Open it from the list again.';
  return 'This expense was changed meanwhile. Save again to replace it with yours.';
}

/** What is typed about an expense, and sending it. */
export function useExpenseForm(input: Input) {
  const { page, today, expense } = input;
  const { categories } = page.data;
  const saved = expense ? fieldsOf(expense) : undefined;
  const [start] = useState(() => saved ?? emptyFields(today, categories[0] ?? 'Other'));
  const [fields, setFields] = useState(start);
  // What the server had when the person last looked: a change replaces the whole expense.
  const [known, setKnown] = useState(start);
  // Decided once: when it changes meanwhile, a change meant for the days ahead must not become one for all.
  const [firstDay] = useState(() => expense && firstDayToChange(page.data, expense, today));
  const [chosen, setChosen] = useState<Scope>('future');
  const scope = firstDay ? chosen : 'all';
  const [problems, setProblems] = useState<Problems>({});
  const [news, setNews] = useState<string>();
  const isChanged = !isSame(fields, start);
  const { run, goOn, isPending, problem } = useSend(input, fields, scope, isChanged);

  const onChange = (part: Partial<Fields>) => {
    setFields({ ...fields, ...part });
    setProblems({});
    setNews(undefined);
  };
  const chooseScope = (next: Scope) => {
    setChosen(next);
    // Only the whole expense can become one that happens once.
    if (next === 'future' && fields.repeat === 'once')
      onChange({ repeat: start.repeat, until: start.until });
  };
  const submit = () => {
    const found = problemsOf(fields, today, scope === 'future' ? firstDay : undefined);
    setProblems(found);
    setNews(undefined);
    if (Object.keys(found).length) return;
    const meanwhile = changedMeanwhile({ saved, known, fields, firstDay });
    if (meanwhile === 'saved') return goOn();
    // Once told, a second press replaces it. One split in two stays refused.
    if (meanwhile && saved && !firstDay) setKnown(saved);
    if (meanwhile) return setNews(meanwhile);
    run('save');
  };
  const isIncomplete = Object.keys(problems).length > 0;
  return {
    card: { fields, problems, onChange },
    scope,
    setScope: chooseScope,
    /** Undefined when a change can only be for every date. */
    firstDay,
    isChanged,
    submit,
    run,
    isPending,
    message: isIncomplete ? 'Not saved yet. Correct what is marked.' : (news ?? problem),
  };
}
