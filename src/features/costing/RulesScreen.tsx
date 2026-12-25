import { useState } from 'react';

import { type Page, StorePage, useStoreChange } from '@/features/business';
import { Button, EmptyState, ErrorText, Text } from '@/shared/ui';

import { COSTING, type Costing, readCosting, type Rules, saveRules } from './api';
import { Categories } from './Categories';
import type { Problems } from './fields';
import { Markups, OtherCosts, Rounding } from './RulesCards';
import { type RulesFields, rulesFieldsOf, rulesOf, rulesProblemsOf } from './rulesFields';

function useRulesForm(page: Page<Costing>) {
  const [before] = useState(() => rulesFieldsOf(page.data.rules));
  const [fields, setFields] = useState(before);
  const [problems, setProblems] = useState<Problems>({});
  const [open, setOpen] = useState<string>();
  const saving = useStoreChange({
    storeId: page.store.id,
    stale: [COSTING],
    next: '/costing',
    isFilledIn: JSON.stringify(fields) !== JSON.stringify(before),
    change: (token, rules: Rules) => saveRules(token, rules),
  });

  const save = () => {
    const found = rulesProblemsOf(fields);
    setProblems(found);
    const wrong = Object.keys(found);
    if (!wrong.length) return saving.run(rulesOf(fields));
    // What is marked has to be in sight.
    const category = fields.categories.find(({ id }) =>
      wrong.some((name) => name.startsWith(`${id}:`)),
    );
    if (category) setOpen(category.id);
  };
  const onChange = (part: Partial<RulesFields>) => {
    setFields((now) => ({ ...now, ...part }));
    setProblems({});
  };
  return { fields, problems, onChange, open, onOpen: setOpen, save, saving };
}

function RulesForm(page: Page<Costing>) {
  const { fields, problems, onChange, open, onOpen, save, saving } = useRulesForm(page);
  const form = { fields, problems, onChange, currency: page.store.currency };
  const isIncomplete = Object.keys(problems).length > 0;
  return (
    <>
      <Text color="textMuted">
        These decide the suggested prices. No price in Shopify changes by saving them.
      </Text>
      <Markups {...form} />
      <Rounding {...form} />
      <OtherCosts {...form} />
      <Categories {...form} open={open} onOpen={onOpen} />
      <ErrorText
        message={isIncomplete ? 'Not saved yet. Correct what is marked.' : saving.problem}
      />
      <Button
        label="Save rules"
        loading={saving.isPending}
        disabled={page.isOutdated}
        onPress={save}
      />
    </>
  );
}

/** How the store gets from what a product costs to its price. */
export function RulesScreen() {
  return (
    <StorePage title="Pricing rules" parent="/costing" read={readCosting}>
      {(page) =>
        page.canChange ? (
          <RulesForm {...page} />
        ) : (
          <EmptyState
            title="Only for the owner and managers"
            message="They decide how prices are made."
          />
        )
      }
    </StorePage>
  );
}
