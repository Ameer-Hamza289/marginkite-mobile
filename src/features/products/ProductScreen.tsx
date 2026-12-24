import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';

import { type Page, StorePage } from '@/features/business';
import { Button, ErrorText, Text, useAnnounce, useLeaveGuard } from '@/shared/ui';

import { type Product, readProduct } from './api';
import {
  editsOf,
  type Fields,
  fieldsOf,
  isCounted,
  type Problems,
  type Typed,
  withoutSaved,
} from './edit';
import { useProductChanges } from './useProductChanges';
import { VariantCard } from './VariantCard';
import { Visibility } from './Visibility';

const leaving = {
  discard: {
    title: 'Discard your changes?',
    text: 'They have not been saved yet.',
    yes: 'Discard',
    no: 'Keep them',
    destructive: true,
  },
  leaveIt: {
    title: 'Leave while it is being saved?',
    text: 'It goes on without this page.',
    yes: 'Leave',
    no: 'Stay',
  },
};

/** What was typed, and saving it. */
function useEdit(page: Page<Product>) {
  const [typed, setTyped] = useState<Typed>({});
  const [problems, setProblems] = useState<Record<string, Problems>>({});
  const saving = useProductChanges(page, (change) =>
    setTyped((before) => withoutSaved(before, page.data, change)),
  );
  const edits = editsOf(page.data, typed);
  useLeaveGuard(
    { filledIn: edits.isChanged, busy: saving.isPending, isBusy: saving.isBusy },
    leaving,
  );

  const type = (id: string, fields: Partial<Fields>) => {
    setTyped({ ...typed, [id]: { ...typed[id], ...fields } });
    setProblems({});
    saving.forget();
  };
  const save = () => {
    setProblems(edits.problems);
    if (!Object.keys(edits.problems).length) saving.run(edits.changes);
  };
  return { typed, type, problems, save, saving, isChanged: edits.isChanged };
}

function Notes({ product }: { product: Product }) {
  const hasStock = product.variants.some((variant) => isCounted(product, variant));
  const notes = [
    hasStock ? "The stock is the one at your store's main location." : null,
    product.continueSelling ? 'Customers can still order this product when none is left.' : null,
    product.tooManyVariants ? 'These are the first 100 variants. Shopify has the rest.' : null,
  ];
  return notes.map((note) =>
    note ? (
      <Text key={note} size="label" color="textMuted">
        {note}
      </Text>
    ) : null,
  );
}

function OneProduct(page: Page<Product>) {
  const product = page.data;
  const { typed, type, problems, save, saving, isChanged } = useEdit(page);
  const isSaved = saving.isSaved && !isChanged;
  useAnnounce(saving.problem ?? (isSaved ? 'Saved' : undefined));

  return (
    <>
      <Visibility {...page} />
      {product.variants.map((variant) => (
        <VariantCard
          key={variant.id}
          product={product}
          variant={variant}
          fields={fieldsOf(variant, typed)}
          problems={problems[variant.id]}
          disabled={saving.isPending}
          onType={(fields) => type(variant.id, fields)}
        />
      ))}
      <Notes product={product} />
      <ErrorText message={saving.problem} />
      {isSaved ? <Text color="brand">Saved in Shopify.</Text> : null}
      <Button
        label="Save"
        loading={saving.isPending}
        disabled={!isChanged || page.isOffline}
        onPress={save}
      />
      {product.adminUrl?.startsWith('https://') ? (
        <Button
          label="Open in Shopify"
          variant="quiet"
          onPress={() => void Linking.openURL(product.adminUrl!).catch(() => undefined)}
        />
      ) : null}
    </>
  );
}

/** One product: its stock, its prices and whether customers see it. */
export function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <StorePage title="Product" parent="/products" read={readProduct(id)}>
      {(page) => <OneProduct {...page} />}
    </StorePage>
  );
}
