import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { type Page, StoreFrame, StoreScroll } from '@/features/business';
import { dayIn } from '@/shared/format';
import { BottomBar, Button, Card, ChoiceList, EmptyState, ErrorText, questions } from '@/shared/ui';

import { type Expense, type Expenses, readExpenses } from './api';
import { Category, WhatItWas, When } from './ExpenseFields';
import { useExpenseForm } from './useExpenseForm';
import {
  findExpense,
  isStopped,
  questionBeforeDeleting,
  questionBeforeStopping,
  scopes,
} from './words';

type FormProps = { page: Page<Expenses>; expense?: Expense };
type OwnForm = ReturnType<typeof useExpenseForm>;
type EndProps = { expense: Expense; page: Page<Expenses>; today: string; form: OwnForm };

/** The ways to be done with an expense. */
function EndIt({ expense, page, today, form }: EndProps) {
  const disabled = page.isOutdated || page.isReading || form.isPending;
  const stop = async () => {
    if (await questions.ask(questionBeforeStopping(expense, today, form.isChanged)))
      form.run('stop');
  };
  const remove = async () => {
    const question = questionBeforeDeleting(expense, page.store.currency);
    if (await questions.ask(question)) form.run('delete');
  };
  return (
    <>
      {expense.repeat && !isStopped(expense.repeat, today) ? (
        <Button
          label="Stop repeating"
          variant="secondary"
          disabled={disabled}
          onPress={() => void stop()}
        />
      ) : null}
      <Button label="Delete" variant="quiet" disabled={disabled} onPress={() => void remove()} />
    </>
  );
}

function ExpenseForm({ page, expense }: FormProps) {
  const today = dayIn(page.store.timezone, new Date());
  const form = useExpenseForm({ page, today, expense });
  const { card, scope, setScope, firstDay, submit, isPending, message } = form;
  const { categories, metaConnected } = page.data;

  const bar = (
    <BottomBar>
      <ErrorText message={message} />
      <Button
        testID="expense-save"
        label={expense ? 'Save' : 'Add expense'}
        loading={isPending || page.isReading}
        disabled={page.isOutdated || page.isReading}
        onPress={submit}
      />
    </BottomBar>
  );
  return (
    <StoreScroll page={page} bar={bar}>
      {firstDay ? (
        <Card title="Which dates to change" icon="calendar-number-outline">
          <ChoiceList choices={scopes(firstDay)} chosen={scope} onChoose={setScope} />
        </Card>
      ) : null}
      <WhatItWas {...card} />
      <Category {...card} categories={categories} metaConnected={metaConnected} />
      <When {...card} today={today} from={scope === 'future' ? firstDay : undefined} />
      {expense ? <EndIt expense={expense} page={page} today={today} form={form} /> : null}
    </StoreScroll>
  );
}

export function NewExpenseScreen() {
  return (
    <StoreFrame title="Add expense" parent="/expenses" read={readExpenses}>
      {(page) => <ExpenseForm page={page} />}
    </StoreFrame>
  );
}

/** The expense in the route, kept once it is deleted: what is typed must not vanish, nor the way back. */
function OneExpense({ page, id }: { page: Page<Expenses>; id: string }) {
  const found = findExpense(page.data, id);
  const [expense, setExpense] = useState(found);
  if (found && found !== expense) setExpense(found);

  if (!expense) {
    return <EmptyState title="Expense not found" message="It may have been deleted." />;
  }
  return <ExpenseForm page={page} expense={expense} />;
}

export function ExpenseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <StoreFrame title="Expense" parent="/expenses" read={readExpenses}>
      {(page) => <OneExpense page={page} id={id} />}
    </StoreFrame>
  );
}
