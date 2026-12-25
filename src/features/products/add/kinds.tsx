import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';
import { Button, Card, ErrorText, SwitchRow, Text, TextField } from '@/shared/ui';

import type { CardProps } from './cards';
import {
  emptyVariant,
  MOST_OPTIONS,
  type Option,
  type Problems,
  type VariantFields,
  variantNames,
} from './fields';

const examples = [
  { name: 'Such as Size', values: 'Such as Small, Medium, Large' },
  { name: 'Such as Colour', values: 'Such as Gold, Silver' },
  { name: 'Such as Material', values: 'Such as Steel, Leather' },
];

export function Options({ fields: { options }, problems, onChange }: CardProps) {
  const type = (at: number, part: Partial<Option>) =>
    onChange({
      options: options.map((option, index) => (index === at ? { ...option, ...part } : option)),
    });
  return (
    <Card title="Sizes and colours" icon="options-outline">
      {options.length ? null : (
        <Text color="textMuted">Only for a product that comes in more than one kind.</Text>
      )}
      {options.map((option, index) => (
        <View key={index} style={styles.group}>
          <TextField
            testID={`option-${index}-name`}
            label={`Option ${index + 1}`}
            placeholder={examples[index]?.name}
            maxLength={60}
            value={option.name}
            onChangeText={(name) => type(index, { name })}
            error={problems[`option/${index}/name`]}
          />
          <TextField
            testID={`option-${index}-values`}
            label="Choices, with commas between"
            spokenLabel={`Choices of option ${index + 1}, with commas between`}
            placeholder={examples[index]?.values}
            maxLength={2_000}
            value={option.values}
            onChangeText={(values) => type(index, { values })}
            error={problems[`option/${index}/values`]}
          />
          <Button
            label={`Remove option ${index + 1}`}
            variant="quiet"
            onPress={() => onChange({ options: options.filter((_, at) => at !== index) })}
          />
        </View>
      ))}
      <ErrorText message={problems.options} />
      {options.length < MOST_OPTIONS ? (
        <Button
          label={options.length ? 'Add another option' : 'Add an option'}
          variant="secondary"
          onPress={() => onChange({ options: [...options, { name: '', values: '' }] })}
        />
      ) : null}
    </Card>
  );
}

type VariantProps = {
  name: string;
  typed: VariantFields;
  problems: Problems;
  isCounted: boolean;
  onType: (part: Partial<VariantFields>) => void;
};

function Variant({ name, typed, problems, isCounted, onType }: VariantProps) {
  const spoken = (label: string) => (name ? `${label}, ${name}` : label);
  const field = (key: keyof VariantFields, label: string) => ({
    testID: `variant-${name}-${key}`,
    label,
    spokenLabel: spoken(label),
    value: typed[key],
    onChangeText: (text: string) => onType({ [key]: text }),
    error: problems[`variant/${name}/${key}`],
  });
  return (
    <View style={styles.group}>
      {name ? <Text strong>{name}</Text> : null}
      {isCounted ? (
        <TextField
          {...field('stock', 'How many you have')}
          placeholder="0"
          keyboardType="number-pad"
        />
      ) : null}
      {name ? (
        <TextField {...field('price', 'Another price (optional)')} keyboardType="decimal-pad" />
      ) : null}
      <TextField
        {...field('sku', 'SKU (optional)')}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={255}
      />
    </View>
  );
}

/** What each kind of the product has of its own. */
export function Stock({ fields, problems, onChange }: CardProps) {
  const { variants, isCounted } = fields;
  return (
    <Card title="Stock" icon="file-tray-stacked-outline">
      <SwitchRow
        label="Count the stock"
        details="Shopify takes off what is sold"
        value={isCounted}
        onChange={(next) => onChange({ isCounted: next })}
      />
      {variantNames(fields).map((name) => (
        <Variant
          key={name}
          name={name}
          typed={variants[name] ?? emptyVariant}
          problems={problems}
          isCounted={isCounted}
          onType={(part) =>
            onChange({
              variants: { ...variants, [name]: { ...emptyVariant, ...variants[name], ...part } },
            })
          }
        />
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({ group: { gap: spacing.sm } });
