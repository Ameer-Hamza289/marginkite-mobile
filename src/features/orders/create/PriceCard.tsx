import { Card, ChoiceList, Text, TextField } from '@/shared/ui';

import type { CardProps } from './newOrder';
import { OfferRow } from './OfferRow';
import { knownCode } from './fields';
import type { KnownDiscount } from './schemas';

const SHOWN = 5;

const kinds = [
  { id: 'percent', name: 'Percent off' },
  { id: 'amount', name: 'Amount off' },
  { id: 'shipping', name: 'Free shipping' },
] as const;

/** What a code takes off, asked when the store's own codes do not say. */
function UnknownCode({ fields, problems, onChange }: CardProps) {
  const { discountKind } = fields;
  return (
    <>
      <Text size="label" color="textMuted">
        This is not one of the codes MarginKite can read from Shopify. Say what it takes off.
      </Text>
      <ChoiceList
        choices={kinds}
        chosen={discountKind}
        onChoose={(kind) => onChange({ discountKind: kind })}
      />
      {discountKind === 'shipping' ? null : (
        <TextField
          label={discountKind === 'percent' ? 'Percent' : 'Amount'}
          keyboardType="decimal-pad"
          value={fields.discountValue}
          onChangeText={(discountValue) => onChange({ discountValue })}
          error={problems.discountValue}
        />
      )}
    </>
  );
}

/** What changes the price of the products: a discount code and shipping. */
export function PriceCard({ codes, ...form }: CardProps & { codes: KnownDiscount[] }) {
  const { fields, problems, onChange } = form;
  const typed = fields.code.trim().toLowerCase();
  const known = knownCode(codes, typed);
  const offered = codes.filter(({ code }) => code.toLowerCase().includes(typed)).slice(0, SHOWN);

  return (
    <Card title="Discount and shipping" icon="pricetag-outline">
      <TextField
        label="Discount code (optional)"
        autoCapitalize="characters"
        autoCorrect={false}
        value={fields.code}
        onChangeText={(code) => onChange({ code })}
        maxLength={60}
      />
      {known
        ? null
        : offered.map(({ code, summary }) => (
            <OfferRow
              icon="pricetag-outline"
              key={code}
              label={[code, summary].filter(Boolean).join(' · ')}
              onPress={() => onChange({ code })}
            />
          ))}
      {known?.summary ? <Text color="textMuted">{known.summary}</Text> : null}
      {known && !known.allItems ? (
        <Text size="label" color="danger">
          This code is for some products only. Here it counts for the whole order.
        </Text>
      ) : null}
      {typed && !known ? <UnknownCode {...form} /> : null}
      <TextField
        label="Shipping charge (optional)"
        keyboardType="decimal-pad"
        value={fields.shipping}
        onChangeText={(shipping) => onChange({ shipping })}
        error={problems.shipping}
      />
    </Card>
  );
}
