import { money } from '@/shared/format';
import { Button, Card, SwitchRow, Text, TextField } from '@/shared/ui';

import { AmountField } from './CostFields';
import type { Problems } from './fields';
import { newId, type RulesFields } from './rulesFields';

export type RulesProps = {
  fields: RulesFields;
  problems: Problems;
  currency: string;
  onChange: (part: Partial<RulesFields>) => void;
};

/** The list with one of its entries changed. */
export const withPart = <T,>(all: T[], at: number, part: Partial<T>) =>
  all.map((one, index) => (index === at ? { ...one, ...part } : one));

export function Markups({ fields: { tiers }, problems, onChange }: RulesProps) {
  const change = (at: number, part: Partial<(typeof tiers)[number]>) =>
    onChange({ tiers: withPart(tiers, at, part) });
  return (
    <Card title="Price by total cost" icon="trending-up-outline">
      {tiers.map(({ upTo, markup }, index) => {
        const isLast = index === tiers.length - 1;
        const which = isLast ? 'above that' : `up to ${upTo || 'the cost'}`;
        return [
          isLast ? null : (
            <AmountField
              key={`upTo-${index}`}
              name={`upTo-${index}`}
              label={index ? 'Then up to' : 'Costs up to'}
              value={upTo}
              error={problems[`upTo-${index}`]}
              onType={(typed) => change(index, { upTo: typed })}
            />
          ),
          <AmountField
            key={`markup-${index}`}
            name={`markup-${index}`}
            label={`Sells for this many times its cost, ${which}`}
            value={markup}
            error={problems[`markup-${index}`]}
            onType={(typed) => change(index, { markup: typed })}
          />,
        ];
      })}
    </Card>
  );
}

export function Rounding({ fields, problems, currency, onChange }: RulesProps) {
  const cutoff = fields.roundCutoff || '0';
  return (
    <Card title="Rounding and sales" icon="calculator-outline">
      <AmountField
        name="roundCutoff"
        label="Round up to 99 from"
        value={fields.roundCutoff}
        error={problems.roundCutoff}
        onType={(roundCutoff) => onChange({ roundCutoff })}
      />
      <Text size="label" color="textMuted">
        {`Prices end in 99. From ${cutoff} above a hundred they go up, otherwise down: ${money(3299, currency)} or ${money(3199, currency)}.`}
      </Text>
      <AmountField
        name="comparePct"
        label="Price before the sale, percent above the price"
        value={fields.comparePct}
        error={problems.comparePct}
        onType={(comparePct) => onChange({ comparePct })}
      />
    </Card>
  );
}

const MOST_COSTS = 10;

/** What the store counts for each product besides the usual three. */
export function OtherCosts({ fields: { costFields }, problems, onChange }: RulesProps) {
  return (
    <Card title="Your other costs" icon="gift-outline">
      <Text size="label" color="textMuted">
        Purchase, packaging and shipping always count. Add what else goes into a parcel.
      </Text>
      {costFields.map(({ key, label, lostOnReturn }, index) => (
        <Card key={key}>
          <TextField
            label="Name"
            testID={`cost-name-${index}`}
            value={label}
            error={problems[`cost:${key}`]}
            onChangeText={(typed) =>
              onChange({ costFields: withPart(costFields, index, { label: typed }) })
            }
            maxLength={30}
          />
          <SwitchRow
            label="Lost when a parcel comes back"
            value={lostOnReturn}
            onChange={(isLost) =>
              onChange({ costFields: withPart(costFields, index, { lostOnReturn: isLost }) })
            }
          />
          <Button
            label={`Take out ${label || 'this cost'}`}
            variant="quiet"
            onPress={() => onChange({ costFields: costFields.filter((one) => one.key !== key) })}
          />
        </Card>
      ))}
      {costFields.length < MOST_COSTS ? (
        <Button
          label="Add a cost"
          variant="secondary"
          onPress={() =>
            onChange({
              costFields: [...costFields, { key: newId(), label: '', lostOnReturn: true }],
            })
          }
        />
      ) : null}
    </Card>
  );
}
