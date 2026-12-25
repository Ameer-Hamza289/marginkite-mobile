import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';
import { Button, Card, Chip, ChoiceList, Text, TextField } from '@/shared/ui';

import type { CourierRule } from './api';
import type { RuleFields } from './fields';
import { useCourierName, useCouriers } from './useCouriers';
import type { Form } from './useSettingsForm';

const ways = [
  { id: 'suggest', name: 'Suggest one while booking' },
  { id: 'auto', name: 'Choose automatically, also for automatic booking' },
  { id: 'off', name: 'Leave it to me' },
] as const;

type Kind = { id: CourierRule['when']; label: string; asks: string; example: string };

/** An amount is typed in the store's currency, which the field says. */
const kindsIn = (currency: string): Kind[] => [
  { id: 'city', label: 'City', asks: 'City', example: 'Quetta' },
  { id: 'province', label: 'Province', asks: 'Province', example: 'Balochistan' },
  {
    id: 'codOver',
    label: 'Cash over',
    asks: `Cash on delivery over, in ${currency}`,
    example: '15000',
  },
];

type RuleProps = {
  rule: RuleFields;
  kinds: Kind[];
  index: number;
  problem?: string;
  onChange: (part: Partial<RuleFields>) => void;
  onRemove: () => void;
};

function Rule({ rule, kinds, index, problem, onChange, onRemove }: RuleProps) {
  const kind = kinds.find(({ id }) => id === rule.when)!;
  const couriers = useCouriers();
  const name = useCourierName(rule.courier);
  // The rule stays, and says so, when its courier is no longer connected.
  const isMissing = !couriers.some(({ id }) => id === rule.courier);
  return (
    <Card title={`Rule ${index + 1}`}>
      <View style={styles.chips}>
        {kinds.map(({ id, label }) => (
          <Chip
            key={id}
            label={label}
            selected={id === rule.when}
            onPress={() => {
              // What was typed fits only its own kind.
              if (id !== rule.when) onChange({ when: id, value: '' });
            }}
          />
        ))}
      </View>
      <TextField
        label={kind.asks}
        spokenLabel={`${kind.asks}, rule ${index + 1}`}
        testID={`rule-${index}`}
        placeholder={kind.example}
        value={rule.value}
        error={problem}
        keyboardType={rule.when === 'codOver' ? 'decimal-pad' : 'default'}
        onChangeText={(value) => onChange({ value })}
        maxLength={80}
      />
      <Text strong>Goes with</Text>
      <ChoiceList
        choices={couriers}
        chosen={rule.courier}
        onChoose={(courier) => onChange({ courier })}
      />
      {isMissing ? (
        <Text size="label" color="danger">
          {`${name} is not connected, so this rule does nothing.`}
        </Text>
      ) : null}
      <Button label={`Remove rule ${index + 1}`} variant="quiet" onPress={onRemove} />
    </Card>
  );
}

const MOST_RULES = 50;

function Rules({
  form: { fields, problems, onChange },
  currency,
}: {
  form: Form;
  currency: string;
}) {
  const rules = fields.courierRules;
  const kinds = kindsIn(currency);
  const first = useCouriers()[0]?.id ?? '';
  const replace = (courierRules: RuleFields[]) => onChange({ courierRules });
  return (
    <>
      <Text color="textMuted">
        Rules come before everything else. When two fit an order, the upper one counts.
      </Text>
      {rules.map((rule, index) => (
        <Rule
          // They have no id, and never change places.
          key={index}
          rule={rule}
          kinds={kinds}
          index={index}
          problem={problems[`rule-${index}`]}
          onChange={(part) =>
            replace(rules.map((one, at) => (at === index ? { ...one, ...part } : one)))
          }
          onRemove={() => replace(rules.filter((_one, at) => at !== index))}
        />
      ))}
      {rules.length < MOST_RULES ? (
        <Button
          label="Add a rule"
          variant="secondary"
          onPress={() => replace([...rules, { when: 'city', value: '', courier: first }])}
        />
      ) : null}
    </>
  );
}

/** For stores with more than one courier: which of them an order goes with. */
export function CourierSection({ form, currency }: { form: Form; currency: string }) {
  const { fields, onChange } = form;
  const couriers = useCouriers();
  const usual = couriers.find(({ id }) => id === fields.defaultCourier) ?? couriers[0];
  return (
    <>
      <Card title="Usual courier" icon="car-outline">
        <ChoiceList
          choices={couriers}
          chosen={usual?.id}
          onChoose={(defaultCourier) => onChange({ defaultCourier })}
        />
      </Card>
      <Card title="Best courier for an order" icon="sparkles-outline">
        <Text size="label" color="textMuted">
          Judged by your own finished parcels to that city.
        </Text>
        <ChoiceList
          choices={ways}
          chosen={fields.courierChoice}
          onChoose={(courierChoice) => onChange({ courierChoice })}
        />
      </Card>
      <Rules form={form} currency={currency} />
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
