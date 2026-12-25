import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';
import { Button, Card, ErrorText, SwitchRow, Text, TextField } from '@/shared/ui';

import type { CardProps } from './cards';
import {
  carriedOver,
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

type OptionProps = Pick<CardProps, 'problems' | 'disabled'> & {
  option: Option;
  index: number;
  onType: (part: Partial<Option>) => void;
  onRemove: () => void;
};

function OneOption({ option, index, problems, disabled, onType, onRemove }: OptionProps) {
  return (
    <View style={styles.group}>
      <TextField
        testID={`option-${index}-name`}
        editable={!disabled}
        label={`Option ${index + 1}`}
        placeholder={examples[index]?.name}
        maxLength={60}
        value={option.name}
        onChangeText={(name) => onType({ name })}
        error={problems[`option/${index}/name`]}
      />
      <TextField
        testID={`option-${index}-values`}
        editable={!disabled}
        label="Choices, with commas between"
        spokenLabel={`Choices of option ${index + 1}, with commas between`}
        placeholder={examples[index]?.values}
        maxLength={2_000}
        value={option.values}
        onChangeText={(values) => onType({ values })}
        error={problems[`option/${index}/values`]}
      />
      <Button
        label={`Remove option ${index + 1}`}
        variant="quiet"
        disabled={disabled}
        onPress={onRemove}
      />
    </View>
  );
}

export function Options({ fields, problems, disabled, onChange }: CardProps) {
  const { options } = fields;
  const change = (next: Option[]) =>
    onChange({ options: next, variants: carriedOver(fields, next) });
  const type = (at: number, part: Partial<Option>) =>
    change(options.map((option, index) => (index === at ? { ...option, ...part } : option)));
  return (
    <Card title="Sizes and colours" icon="options-outline">
      {options.length ? null : (
        <Text color="textMuted">Only for a product that comes in more than one kind.</Text>
      )}
      {options.map((option, index) => (
        <OneOption
          key={index}
          option={option}
          index={index}
          problems={problems}
          disabled={disabled}
          onType={(part) => type(index, part)}
          onRemove={() => change(options.filter((_, at) => at !== index))}
        />
      ))}
      <ErrorText message={problems.options} />
      {options.length < MOST_OPTIONS ? (
        <Button
          label={options.length ? 'Add another option' : 'Add an option'}
          variant="secondary"
          disabled={disabled}
          onPress={() => change([...options, { name: '', values: '' }])}
        />
      ) : null}
    </Card>
  );
}

type OnType = (name: string, part: Partial<VariantFields>) => void;
type VariantProps = {
  name: string;
  typed: VariantFields;
  problems: Problems;
  isCounted: boolean;
  disabled: boolean;
  onType: OnType;
};

// There can be a hundred, too many to draw again at each letter typed.
const Variant = memo(function Variant(props: VariantProps) {
  const { name, typed, problems, isCounted, disabled, onType } = props;
  const spoken = (label: string) => (name ? `${label}, ${name}` : label);
  const field = (key: keyof VariantFields, label: string) => ({
    testID: `variant-${name}-${key}`,
    label,
    spokenLabel: spoken(label),
    value: typed[key],
    editable: !disabled,
    onChangeText: (text: string) => onType(name, { [key]: text }),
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
});

/** What each kind of the product has of its own. */
export function Stock(props: CardProps & { onType: OnType }) {
  const { fields, problems, disabled, onChange, onType } = props;
  const { variants, isCounted } = fields;
  return (
    <Card title="Stock" icon="file-tray-stacked-outline">
      <SwitchRow
        label="Count the stock"
        details="Shopify takes off what is sold"
        value={isCounted}
        disabled={disabled}
        onChange={(next) => onChange({ isCounted: next })}
      />
      {variantNames(fields).map((name) => (
        <Variant
          key={name}
          name={name}
          typed={variants[name] ?? emptyVariant}
          problems={problems}
          isCounted={isCounted}
          disabled={disabled}
          onType={onType}
        />
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({ group: { gap: spacing.sm } });
