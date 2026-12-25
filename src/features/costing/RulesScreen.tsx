import { useState } from 'react';

import { type Page, StoreFrame, StoreScroll, useDraft, useStoreChange } from '@/features/business';
import { BottomBar, Button, ErrorText, questions, Text } from '@/shared/ui';

import { COSTING, type Costing, readCosting, type Rules, saveRules } from './api';
import { Categories } from './Categories';
import type { Problems } from './fields';
import { Markups, OtherCosts, Rounding } from './RulesCards';
import { type RulesFields, rulesFieldsOf, rulesOf, rulesProblemsOf } from './rulesFields';

/** A cost taken out lowers the total and the suggested price of every product, so it is said first. */
function mayTakeOut(saved: Rules, fields: RulesFields) {
  const gone = saved.costFields.filter(
    ({ key }) => !fields.costFields.some((one) => one.key === key),
  );
  if (!gone.length) return Promise.resolve(true);
  return questions.ask({
    title: `Take ${gone.map(({ label }) => label).join(' and ')} out of every product?`,
    text: `Their costs and suggested prices drop by ${gone.length > 1 ? 'them' : 'it'}.`,
    yes: 'Take out',
    destructive: true,
  });
}

function useRulesForm(page: Page<Costing>) {
  const { rules } = page.data;
  const draft = useDraft(rulesFieldsOf(rules), JSON.stringify(rules));
  const { fields } = draft;
  const [news, setNews] = useState<string>();
  const [problems, setProblems] = useState<Problems>({});
  const [open, setOpen] = useState<string>();
  const saving = useStoreChange({
    storeId: page.store.id,
    stale: [COSTING],
    next: '/costing',
    isFilledIn: draft.isFilledIn,
    change: (token, changed: Rules) => saveRules(token, changed),
  });

  const save = async () => {
    const found = rulesProblemsOf(fields);
    setProblems(found);
    setNews(undefined);
    const wrong = Object.keys(found);
    if (!wrong.length && draft.isOvertaken) {
      draft.goOnWith(fields);
      return setNews('The rules were changed meanwhile. Save again to replace them with yours.');
    }
    if (!wrong.length) {
      if (await mayTakeOut(rules, fields)) saving.run(rulesOf(fields));
      return;
    }
    // What is marked has to be in sight.
    const category = fields.categories.find(({ id }) =>
      wrong.some((name) => name.startsWith(`${id}:`)),
    );
    if (category) setOpen(category.id);
  };
  const onChange = (part: Partial<RulesFields>) => {
    draft.type(part);
    setProblems({});
    setNews(undefined);
  };
  const isIncomplete = Object.keys(problems).length > 0;
  return {
    form: { fields, problems, onChange, currency: page.store.currency },
    open,
    onOpen: setOpen,
    save,
    isPending: saving.isPending,
    message: isIncomplete ? 'Not saved yet. Correct what is marked.' : (news ?? saving.problem),
  };
}

function RulesForm(page: Page<Costing>) {
  const { form, open, onOpen, save, isPending, message } = useRulesForm(page);
  const bar = (
    <BottomBar>
      <ErrorText message={message} />
      <Button
        label="Save rules"
        loading={isPending}
        disabled={page.isOutdated}
        onPress={() => void save()}
      />
    </BottomBar>
  );
  return (
    <StoreScroll page={page} bar={bar}>
      <Text color="textMuted">
        These decide the suggested prices. No price in Shopify changes by saving them.
      </Text>
      <Markups {...form} />
      <Rounding {...form} />
      <OtherCosts {...form} />
      <Categories {...form} open={open} onOpen={onOpen} />
    </StoreScroll>
  );
}

/** How the store gets from what a product costs to its price. */
export function RulesScreen() {
  return (
    <StoreFrame title="Pricing rules" parent="/costing" read={readCosting}>
      {(page) => <RulesForm {...page} />}
    </StoreFrame>
  );
}
