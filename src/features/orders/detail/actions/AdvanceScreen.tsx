import { useState } from 'react';

import { money } from '@/shared/format';
import { Button, FigureRow, TextField } from '@/shared/ui';

import { type OrderContext, OrderView } from '../OrderView';
import { OrderScroll } from '../OrderScroll';
import { Line, Section } from '../Section';
import { readAmount } from './amount';
import { ChangeForm } from './ChangeForm';
import { recordAdvance } from './changes';
import { useSubmit } from './useSubmit';

// The names the server knows; it files anything else under "Other".
const methods = ['Bank transfer', 'Easypaisa', 'JazzCash', 'Raast', 'Cash', 'Other'];

function MethodPicker({ chosen, onChoose }: { chosen: string; onChoose: (name: string) => void }) {
  return (
    <Section title="Paid by">
      {methods.map((name) => (
        <Button
          key={name}
          label={name === chosen ? `✓ ${name}` : name}
          accessibilityLabel={name}
          variant="secondary"
          selected={name === chosen}
          onPress={() => onChoose(name)}
        />
      ))}
    </Section>
  );
}

function AdvanceForm(context: OrderContext) {
  const { order, currency } = context;
  const { outstanding } = order.order;
  const unpaid = money(outstanding, currency);
  const [typed, setTyped] = useState(() => String(order.codFix?.paidAhead ?? ''));
  const [method, setMethod] = useState(methods[0]!);
  const [problem, setProblem] = useState<string>();
  const { submit, busy, disabled } = useSubmit(context);

  const record = () => {
    const read = readAmount(typed, { max: outstanding, inWords: unpaid });
    setProblem('problem' in read ? read.problem : undefined);
    if ('amount' in read) {
      void submit(recordAdvance(order, { amount: read.amount, method }, currency));
    }
  };

  return (
    <>
      <Section title={order.order.name}>
        <FigureRow label="Unpaid" value={unpaid} />
        <TextField
          label="Amount received"
          keyboardType="decimal-pad"
          value={typed}
          onChangeText={setTyped}
          error={problem}
        />
      </Section>
      <MethodPicker chosen={method} onChoose={setMethod} />
      <Button label="Record payment" loading={busy} disabled={disabled} onPress={record} />
    </>
  );
}

export function AdvanceScreen() {
  return (
    <OrderView title="Advance">
      {(context) =>
        context.order.order.outstanding > 0.5 && !context.order.order.cancelled ? (
          <ChangeForm context={context} form={AdvanceForm} />
        ) : (
          <OrderScroll context={context}>
            <Line>Nothing is left to pay on this order.</Line>
          </OrderScroll>
        )
      }
    </OrderView>
  );
}
