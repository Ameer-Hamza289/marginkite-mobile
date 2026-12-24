import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';
import { Card, Chip, ChoiceList, DateField, Text, TextField } from '@/shared/ui';

import type { Fields, Problems } from './fields';
import { repeats } from './words';

export type CardProps = {
  fields: Fields;
  problems: Problems;
  onChange: (part: Partial<Fields>) => void;
};

const choices = [
  { id: 'once', name: 'One time' },
  { id: 'week', name: repeats.week },
  { id: 'month', name: repeats.month },
  { id: 'year', name: repeats.year },
] as const;

export function WhatItWas({ fields, problems, onChange }: CardProps) {
  return (
    <Card title="Expense" icon="receipt-outline">
      <TextField
        testID="expense-item"
        label="What for"
        placeholder="Such as Shop rent"
        maxLength={120}
        value={fields.item}
        onChangeText={(item) => onChange({ item })}
        error={problems.item}
      />
      <TextField
        testID="expense-amount"
        label="Amount"
        keyboardType="decimal-pad"
        value={fields.amount}
        onChangeText={(amount) => onChange({ amount })}
        error={problems.amount}
      />
      <TextField
        label="Note (optional)"
        maxLength={300}
        value={fields.note}
        onChangeText={(note) => onChange({ note })}
      />
    </Card>
  );
}

type CategoryProps = CardProps & { categories: string[]; metaConnected: boolean };

export function Category({ fields, onChange, categories, metaConnected }: CategoryProps) {
  return (
    <Card title="Category" icon="pricetag-outline">
      <View style={styles.chips}>
        {categories.map((name) => (
          <Chip
            key={name}
            label={name}
            selected={fields.category === name}
            onPress={() => onChange({ category: name })}
          />
        ))}
      </View>
      {metaConnected && fields.category === 'Meta Ads' ? (
        <Text size="label" color="textMuted">
          What you spend on Meta is already read from your ad account. This only counts in a month
          that Meta says nothing about. Card tax and other costs of ads belong under Marketing.
        </Text>
      ) : null}
    </Card>
  );
}

type WhenProps = CardProps & { today: string; hidesFirst: boolean };

export function When({ fields, problems, onChange, today, hidesFirst }: WhenProps) {
  const isOnce = fields.repeat === 'once';
  return (
    <Card title="When" icon="calendar-outline">
      {hidesFirst ? null : (
        <DateField
          testID="expense-date"
          label={isOnce ? 'Date' : 'First date'}
          value={fields.date}
          last={isOnce ? today : undefined}
          onChange={(date) => onChange({ date })}
          error={problems.date}
        />
      )}
      <ChoiceList
        choices={choices}
        chosen={fields.repeat}
        onChoose={(repeat) => onChange({ repeat, ...(repeat === 'once' ? { until: '' } : {}) })}
      />
      {isOnce ? null : (
        <DateField
          label="Last date (optional)"
          placeholder="Keeps going"
          value={fields.until}
          first={fields.date}
          onChange={(until) => onChange({ until })}
          error={problems.until}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
