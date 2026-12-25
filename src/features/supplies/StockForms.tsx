import { useState } from 'react';

import { type Page, StoreScroll, useSendOnce, useStoreChange } from '@/features/business';
import { amountIn, exactMoney, quantity } from '@/shared/format';
import { Button, Card, ErrorText, Text, TextField } from '@/shared/ui';

import {
  aboutSupply,
  type Count,
  type Restock,
  restock,
  saveCount,
  type Supply,
  type SupplyAndMoves,
} from './api';
import { SupplyPage, supplyRoute } from './SupplyPage';
import { differenceOf } from './words';

const LONGEST_NOTE = 60;
const checkFirst = 'Check the count of this supply before you try again.';

type FormProps = { supply: Supply; page: Page<SupplyAndMoves> };

function NoteField({ value, onChange }: { value: string; onChange: (note: string) => void }) {
  return (
    <TextField
      label="Note (optional)"
      maxLength={LONGEST_NOTE}
      value={value}
      onChangeText={onChange}
    />
  );
}

type Bought = { qty: string; price: string; note: string };
type RestockProblems = Partial<Record<keyof Bought, string>>;

function problemsOf({ qty, price }: Bought): RestockProblems {
  const isPriceWrong = price.trim() !== '' && amountIn(price) === undefined;
  return {
    ...(amountIn(qty) ? {} : { qty: 'Enter how many, such as 100' }),
    ...(isPriceWrong ? { price: 'Enter a price, such as 3.50, or nothing' } : {}),
  };
}

function useRestock({ supply, page }: FormProps) {
  const [typed, setTyped] = useState<Bought>({ qty: '', price: '', note: '' });
  const [problems, setProblems] = useState<RestockProblems>({});
  const once = useSendOnce();
  const saving = useStoreChange({
    storeId: page.store.id,
    change: (token, body: Restock) => once(body, (id) => restock(token, supply.id, body, id)),
    stale: aboutSupply(supply.id),
    next: supplyRoute(supply.id),
    ifUnclear: checkFirst,
    isFilledIn: Object.values(typed).some((text) => text.trim()),
  });
  const type = (part: Partial<Bought>) => {
    setTyped({ ...typed, ...part });
    setProblems({});
  };
  const submit = () => {
    const found = problemsOf(typed);
    setProblems(found);
    const qty = amountIn(typed.qty);
    if (!qty || Object.keys(found).length) return;
    saving.run({ qty, unitCost: amountIn(typed.price), note: typed.note.trim() });
  };
  return { typed, type, problems, submit, saving };
}

function RestockForm({ supply, page }: FormProps) {
  const { typed, type, problems, submit, saving } = useRestock({ supply, page });
  const now = supply.unitCost
    ? ` Each costs ${exactMoney(supply.unitCost, page.store.currency)}.`
    : '';

  return (
    <Card title={supply.name}>
      <Text color="textMuted">{`You have ${quantity(supply.onHand)} now.${now}`}</Text>
      <TextField
        testID="restock-quantity"
        label="How many you bought"
        keyboardType="decimal-pad"
        value={typed.qty}
        onChangeText={(qty) => type({ qty })}
        error={problems.qty}
      />
      <TextField
        label="Price of each (optional)"
        keyboardType="decimal-pad"
        value={typed.price}
        onChangeText={(price) => type({ price })}
        error={problems.price}
      />
      <NoteField value={typed.note} onChange={(note) => type({ note })} />
      <ErrorText message={saving.problem} />
      <Button
        testID="restock-save"
        label="Add stock"
        loading={saving.isPending}
        disabled={page.isOutdated}
        onPress={submit}
      />
    </Card>
  );
}

function CountForm({ supply, page }: FormProps) {
  const [typed, setTyped] = useState({ count: '', note: '' });
  const [wrong, setWrong] = useState<string>();
  const { run, isPending, problem } = useStoreChange({
    storeId: page.store.id,
    change: (token, body: Count) => saveCount(token, supply.id, body, supply.onHand),
    stale: aboutSupply(supply.id),
    next: supplyRoute(supply.id),
    ifUnclear: checkFirst,
    isFilledIn: Boolean(typed.count.trim() || typed.note.trim()),
  });
  const difference = differenceOf(amountIn(typed.count), supply.onHand);
  const submit = () => {
    const count = amountIn(typed.count);
    if (count === undefined) return setWrong('Enter how many you counted, such as 80');
    run({ count, note: typed.note.trim() });
  };
  return (
    <Card title={supply.name}>
      <Text color="textMuted">
        {`MarginKite thinks you have ${quantity(supply.onHand)}. The difference is kept in the history.`}
      </Text>
      <TextField
        label="How many you counted"
        keyboardType="decimal-pad"
        value={typed.count}
        onChangeText={(count) => {
          setTyped({ ...typed, count });
          setWrong(undefined);
        }}
        error={wrong}
      />
      {difference ? <Text color="textMuted">{difference}</Text> : null}
      <NoteField value={typed.note} onChange={(note) => setTyped({ ...typed, note })} />
      <ErrorText message={problem} />
      <Button label="Save count" loading={isPending} disabled={page.isOutdated} onPress={submit} />
    </Card>
  );
}

/** More of a supply was bought. */
export function RestockScreen() {
  return (
    <SupplyPage title="Add stock" isForm>
      {(supply, page) => (
        <StoreScroll page={page}>
          <RestockForm supply={supply} page={page} />
        </StoreScroll>
      )}
    </SupplyPage>
  );
}

/** What was really counted, when it differs from what MarginKite thinks. */
export function CountScreen() {
  return (
    <SupplyPage title="Correct the count" isForm>
      {(supply, page) => (
        <StoreScroll page={page}>
          <CountForm supply={supply} page={page} />
        </StoreScroll>
      )}
    </SupplyPage>
  );
}
