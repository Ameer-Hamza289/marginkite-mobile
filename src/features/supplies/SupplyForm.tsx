import type { ComponentProps } from 'react';
import { useRef, useState } from 'react';

import {
  type Page,
  StoreFrame,
  StoreScroll,
  useSendOnce,
  useStoreChange,
} from '@/features/business';
import { amountIn } from '@/shared/format';
import {
  BottomBar,
  Button,
  Card,
  ChoiceList,
  ErrorText,
  SwitchRow,
  Text,
  TextField,
} from '@/shared/ui';

import {
  aboutSupply,
  addSupply,
  readSupplies,
  saveSupply,
  type Supply,
  type SupplyDetails,
} from './api';
import {
  changedDetails,
  detailsOf,
  type Fields,
  fieldsOf,
  type Problems,
  problemsOf,
} from './fields';
import { SupplyPage, supplyRoute } from './SupplyPage';

const uses = [
  { id: 'parcel', name: 'Per parcel' },
  { id: 'item', name: 'Per item in the parcel' },
] as const;

type SaveProps = { storeId: string; before: Fields; now: Fields; supply?: Supply };

const isSame = (one: Fields, other: Fields) => JSON.stringify(one) === JSON.stringify(other);

/** What to do with the form: add the supply, or change what was edited of it. */
function useSave({ storeId, before, now, supply }: SaveProps) {
  const once = useSendOnce();
  const sent = useRef<Partial<SupplyDetails>>({});

  const change = async (token: string) => {
    if (supply) {
      const changed = changedDetails(before, now, sent.current);
      if (!Object.keys(changed).length) return;
      sent.current = changed;
      return saveSupply(token, supply.id, changed);
    }
    const added = { ...detailsOf(now), onHand: amountIn(now.onHand) ?? 0 };
    return once(added, (requestId) => addSupply(token, added, requestId));
  };
  return useStoreChange({
    storeId,
    change,
    stale: aboutSupply(supply?.id),
    next: supply ? supplyRoute(supply.id) : '/supplies',
    ifUnclear: supply ? undefined : 'Go back to the list to see whether it was added.',
    isFilledIn: !isSame(before, now),
  });
}

type CardProps = {
  fields: Fields;
  problems: Problems;
  onChange: (part: Partial<Fields>) => void;
};
type TextName = { [K in keyof Fields]: Fields[K] extends string ? K : never }[keyof Fields];

type TypedProps = CardProps & { name: TextName } & Pick<
    ComponentProps<typeof TextField>,
    'label' | 'keyboardType' | 'maxLength' | 'placeholder' | 'autoCapitalize'
  >;

/** One text field of the form, wired to what is typed. */
function Typed({ name, fields, problems, onChange, ...field }: TypedProps) {
  return (
    <TextField
      {...field}
      testID={`supply-${name}`}
      value={fields[name]}
      onChangeText={(typed) => onChange({ [name]: typed })}
      error={problems[name]}
    />
  );
}
function WhatItIs({ isNew, ...card }: CardProps & { isNew: boolean }) {
  return (
    <Card title="Supply" icon="cube-outline">
      <Typed {...card} name="name" label="Name" placeholder="Such as Mailer bag" maxLength={60} />
      {isNew ? (
        <Typed {...card} name="onHand" label="How many you have now" keyboardType="decimal-pad" />
      ) : null}
      <Typed {...card} name="unitCost" label="Each costs (optional)" keyboardType="decimal-pad" />
      <Typed {...card} name="lowAt" label="Warn me at (optional)" keyboardType="decimal-pad" />
    </Card>
  );
}

function HowItIsUsed(card: CardProps) {
  const { fields, onChange } = card;
  return (
    <Card title="How it is used" icon="repeat-outline">
      <ChoiceList
        choices={uses}
        chosen={fields.usePer}
        onChoose={(usePer) => onChange({ usePer })}
      />
      <Typed {...card} name="qtyPer" label="How many each time" keyboardType="decimal-pad" />
      <Typed
        {...card}
        name="matchSkus"
        label="Only for SKUs starting with (optional)"
        placeholder="Such as TJ-EAR, TJ-RNG"
        autoCapitalize="characters"
        maxLength={300}
      />
      <SwitchRow
        label="Comes back when a parcel is returned"
        value={fields.backOnReturn}
        onChange={(backOnReturn) => onChange({ backOnReturn })}
      />
      <Text size="label" color="textMuted">
        For things you use again. Boxes and bags usually are not.
      </Text>
    </Card>
  );
}

type FormPage = Pick<Page<unknown>, 'store' | 'isOutdated' | 'refreshControl' | 'outdated'>;
type FormProps = { page: FormPage; supply?: Supply };

function SupplyForm({ page, supply }: FormProps) {
  const [before] = useState(() => fieldsOf(supply));
  const [fields, setFields] = useState(before);
  const [problems, setProblems] = useState<Problems>({});
  const storeId = page.store.id;
  const { run, isPending, problem } = useSave({ storeId, before, now: fields, supply });

  const card = {
    fields,
    problems,
    onChange: (part: Partial<Fields>) => {
      setFields({ ...fields, ...part });
      setProblems({});
    },
  };
  const submit = () => {
    const found = problemsOf(fields, !supply);
    setProblems(found);
    if (Object.keys(found).length) return;
    run(undefined);
  };
  const isIncomplete = Object.keys(problems).length > 0;
  const bar = (
    <BottomBar>
      <ErrorText message={isIncomplete ? 'Not saved yet. Correct what is marked.' : problem} />
      <Button
        label={supply ? 'Save' : 'Add supply'}
        loading={isPending}
        disabled={page.isOutdated}
        onPress={submit}
      />
    </BottomBar>
  );
  return (
    <StoreScroll page={page} bar={bar}>
      <WhatItIs {...card} isNew={!supply} />
      <HowItIsUsed {...card} />
    </StoreScroll>
  );
}

export function NewSupplyScreen() {
  return (
    <StoreFrame title="Add supply" parent="/supplies" read={readSupplies} area="stockChanges">
      {(page) => <SupplyForm page={page} />}
    </StoreFrame>
  );
}

export function EditSupplyScreen() {
  return (
    <SupplyPage title="Edit supply" isForm>
      {(supply, page) => <SupplyForm page={page} supply={supply} />}
    </SupplyPage>
  );
}
