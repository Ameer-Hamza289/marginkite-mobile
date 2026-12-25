import type { ComponentProps } from 'react';

import { iconSize, useColors } from '@/shared/theme';
import { Button, Card, Icon, ListRow, Text, TextField } from '@/shared/ui';

import { AmountField, usualAmounts } from './CostFields';
import type { Problems } from './fields';
import { type RulesProps, withPart } from './RulesCards';
import { type CategoryFields, newCategory, type RulesFields } from './rulesFields';

type OneProps = {
  category: CategoryFields;
  costFields: RulesFields['costFields'];
  problems: Problems;
  onChange: (part: Partial<CategoryFields>) => void;
  /** Left out for the last one, as the server wants at least one. */
  onRemove?: () => void;
};

function OneCategory({ category, costFields, problems, onChange, onRemove }: OneProps) {
  const { id, extras } = category;
  const text = (name: 'prefix' | 'label' | 'type', label: string) =>
    ({
      label,
      testID: `category-${name}`,
      value: category[name],
      error: problems[`${id}:${name}`],
      onChangeText: (typed: string) => onChange({ [name]: typed }),
    }) satisfies ComponentProps<typeof TextField>;
  const spoken = category.label || 'this kind';
  return (
    <Card>
      <TextField {...text('label', 'Name')} maxLength={40} />
      <TextField
        {...text('prefix', 'SKUs start with')}
        placeholder="Such as RNG"
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={5}
      />
      <TextField {...text('type', 'Type in Shopify (optional)')} maxLength={60} />
      {usualAmounts.map(({ name, label }) => (
        <AmountField
          key={name}
          name={`category-${name}`}
          label={label}
          value={category[name]}
          error={problems[`${id}:${name}`]}
          onType={(typed) => onChange({ [name]: typed })}
        />
      ))}
      {costFields.map(({ key, label }) => (
        <AmountField
          key={key}
          name={`category-${key}`}
          label={label || 'New cost'}
          value={extras[key] ?? ''}
          error={problems[`${id}:${key}`]}
          onType={(typed) => onChange({ extras: { ...extras, [key]: typed } })}
        />
      ))}
      {onRemove ? <Button label={`Take out ${spoken}`} variant="quiet" onPress={onRemove} /> : null}
    </Card>
  );
}

type Props = RulesProps & {
  /** The id of the one that is being edited: all of them at once would be a very long page. */
  open?: string;
  onOpen: (id?: string) => void;
};

/** The usual costs of each kind of product, filled in for a new one. */
export function Categories({ fields, problems, onChange, open, onOpen }: Props) {
  const colors = useColors();
  const { categories, costFields } = fields;
  const add = () => {
    const added = newCategory();
    onChange({ categories: [...categories, added] });
    onOpen(added.id);
  };
  return (
    <Card title="Kinds of products" icon="pricetags-outline">
      <Text size="label" color="textMuted">
        Their usual costs are filled in when you add the cost of a product.
      </Text>
      {categories.map((category, index) => {
        const { id, label, prefix } = category;
        const isOpen = id === open;
        const others = categories.filter((one) => one.id !== id);
        return [
          <ListRow
            key={id}
            label={[label || 'New kind', prefix].filter(Boolean).join(' · ')}
            accessibilityState={{ expanded: isOpen }}
            onPress={() => onOpen(isOpen ? undefined : id)}
            after={
              <Icon
                name={isOpen ? 'chevron-up' : 'chevron-down'}
                size={iconSize.sm}
                color={colors.textMuted}
              />
            }
          />,
          isOpen ? (
            <OneCategory
              key={`${id}-fields`}
              category={category}
              costFields={costFields}
              problems={problems}
              onChange={(part) => onChange({ categories: withPart(categories, index, part) })}
              onRemove={others.length ? () => onChange({ categories: others }) : undefined}
            />
          ) : null,
        ];
      })}
      <Button label="Add a kind" variant="secondary" onPress={add} />
    </Card>
  );
}
