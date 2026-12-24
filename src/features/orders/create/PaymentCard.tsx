import { Card, ChoiceList, Text, TextField } from '@/shared/ui';

import type { CardProps } from './newOrder';

const types = [
  { id: 'cod', name: 'Cash on delivery' },
  { id: 'full', name: 'Paid in full' },
  { id: 'part', name: 'Part paid' },
] as const;

/** What the customer has paid already, and how. */
export function PaymentCard({
  fields,
  problems,
  onChange,
  methods,
}: CardProps & { methods: string[] }) {
  const { payment } = fields;
  return (
    <Card title="Payment" icon="cash-outline">
      <ChoiceList
        choices={types}
        chosen={payment}
        onChoose={(type) => onChange({ payment: type })}
      />
      {payment === 'part' ? (
        <TextField
          label="Amount paid"
          keyboardType="decimal-pad"
          value={fields.paid}
          onChangeText={(paid) => onChange({ paid })}
          error={problems.paid}
        />
      ) : null}
      {payment === 'cod' ? null : (
        <>
          <Text size="label" strong>
            Paid by
          </Text>
          <ChoiceList
            choices={methods.map((name) => ({ id: name, name }))}
            chosen={fields.method}
            onChoose={(method) => onChange({ method })}
          />
        </>
      )}
    </Card>
  );
}
