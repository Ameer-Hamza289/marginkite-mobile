import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking } from 'react-native';

import { type Page, StorePage } from '@/features/business';
import { Button, ErrorText, Text, useAnnounce, useLeaveGuard } from '@/shared/ui';

import { type Product, readProduct, type Variant } from './api';
import {
  changesOf,
  type FieldName,
  isCounted,
  type Problems,
  problemsOf,
  stillTyped,
  type Typed,
  withNews,
  withoutMade,
  withTyped,
} from './edit';
import { useProductChanges } from './useProductChanges';
import { nameOf, VariantCard } from './VariantCard';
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
    text: 'It goes on without this page. Look at the product afterwards: part of it may not be saved.',
    yes: 'Leave',
    no: 'Stay',
  },
};

type Saving = ReturnType<typeof useProductChanges>;

function useTyped(product: Product) {
  const [typed, setTyped] = useState<Typed>({});
  const open = stillTyped(typed, product);
  if (open !== typed) setTyped(open);

  const type = useCallback(
    (variant: Variant, name: FieldName, text: string) =>
      setTyped((before) => withTyped(before, variant, name, text)),
    [],
  );
  return { typed: open, type, replace: setTyped, isChanged: Object.keys(open).length > 0 };
}

/** What was typed, what is wrong with it, and saving it. */
function useEdit(page: Page<Product>, hiding: Saving) {
  const { typed, type, replace, isChanged } = useTyped(page.data);
  // What was wrong at the last try. It says nothing about what is typed after it.
  const [tried, setTried] = useState<{ typed: Typed; problems: Record<string, Problems> }>();
  const saving = useProductChanges(page, (change) =>
    replace((before) => withoutMade(before, page.data, change)),
  );
  useLeaveGuard(
    {
      filledIn: isChanged,
      busy: saving.isPending || hiding.isPending,
      isBusy: () => saving.isBusy() || hiding.isBusy(),
    },
    leaving,
  );

  /** What to send of what is typed, given the product; nothing, once what is wrong is shown. */
  const changesFor = (product: Product) => {
    const open = stillTyped(typed, product);
    const found = problemsOf(product, open);
    if (!Object.keys(found).length) {
      setTried(undefined);
      return changesOf(product, open);
    }
    const news = withNews(open, product);
    setTried({ typed: news, problems: found });
    replace(news);
  };
  // Checked against what Shopify has right before sending, not this page: stock may have sold since.
  const save = () => saving.run(changesFor);
  const problems = tried?.typed === typed ? tried.problems : noProblems;
  return { typed, type, problems, save, saving, isChanged };
}
const noProblems: Record<string, Problems> = {};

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

/** What became of saving, beside the button: the field it is about can be far up the page. */
function Outcome({ product, edit }: { product: Product; edit: ReturnType<typeof useEdit> }) {
  const { saving, problems, isChanged } = edit;
  const isSaved = saving.isSaved && !isChanged;
  useAnnounce(isSaved ? 'Saved' : undefined);
  const wrong = product.variants.filter(({ id }) => problems[id]).map(nameOf);

  if (wrong.length) return <ErrorText message={`Not saved yet. Look at ${wrong.join(', ')}.`} />;
  if (saving.problem) return <ErrorText message={saving.problem} />;
  return isSaved ? <Text color="brand">Saved in Shopify.</Text> : null;
}

function OneProduct(page: Page<Product>) {
  const product = page.data;
  const hiding = useProductChanges(page);
  const edit = useEdit(page, hiding);
  const { typed, type, problems, save, saving, isChanged } = edit;
  // Before the newest numbers are in, nobody can tell whether this would undo something.
  const canSave = isChanged && !page.isOutdated && !page.isReading;

  return (
    <>
      <Visibility page={page} saving={hiding} />
      {product.variants.map((variant) => (
        <VariantCard
          key={variant.id}
          product={product}
          variant={variant}
          typed={typed[variant.id]}
          problems={problems[variant.id]}
          disabled={saving.isPending}
          onType={type}
        />
      ))}
      <Notes product={product} />
      <Outcome product={product} edit={edit} />
      <Button label="Save" loading={saving.isPending} disabled={!canSave} onPress={save} />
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
