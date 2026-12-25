import { useCallback, useState } from 'react';

import {
  type Page,
  StoreFrame,
  StoreScroll,
  useSendOnce,
  useStoreChange,
} from '@/features/business';
import { BottomBar, Button, Card, ErrorText, SwitchRow } from '@/shared/ui';

import { addProduct, type ListedProduct, readProducts } from '../api';
import { type CardProps, Prices, WhatItIs } from './cards';
import {
  emptyFields,
  emptyVariant,
  type Fields,
  type Photo,
  type Problems,
  problemsOf,
  productOf,
  type VariantFields,
} from './fields';
import { Options, Stock } from './kinds';
import { PhotosCard, useChoosing } from './PhotosCard';

type Products = { products: ListedProduct[] };

/** Shopify allows an SKU twice, but costs and stock are kept by it. */
const ownerOf = (products: ListedProduct[]) => {
  const owners = new Map(
    products.flatMap(({ title, variants }) =>
      variants.flatMap(({ sku }) => (sku ? [[sku.trim().toUpperCase(), title] as const] : [])),
    ),
  );
  return (sku: string) => owners.get(sku.trim().toUpperCase());
};

// The photos are megabytes, too much to go through at each letter typed.
const typedText = (fields: Fields) => JSON.stringify({ ...fields, photos: [] });
const isFilledIn = (fields: Fields) =>
  fields.photos.length > 0 || typedText(fields) !== typedText(emptyFields);

/** Said when it may have been added. The list was read again by then, but can still be the one before. */
const whereToLook = (products: ListedProduct[], title: string) =>
  products.some((product) => product.title.toLowerCase() === title.trim().toLowerCase())
    ? 'A product with this name is in your list. Look at it before you add this one.'
    : 'Look for it in the list of products before you try again.';

function useAdding(page: Page<Products>, fields: Fields, isChoosing: boolean) {
  const once = useSendOnce();
  return useStoreChange({
    storeId: page.store.id,
    change: (token, added: Fields) => {
      const product = productOf(added);
      // The photos themselves are megabytes; where they are kept tells them apart as well.
      const same = { ...product, media: added.photos.map(({ uri }) => uri) };
      return once(same, (requestId) => addProduct(token, product, requestId));
    },
    stale: [readProducts.name],
    next: '/products',
    ifUnclear: whereToLook(page.data.products, fields.title),
    isFilledIn: isChoosing || isFilledIn(fields),
  });
}

/** The same object while nothing is wrong, so that what does not change is not drawn again. */
const forget = (problems: Problems) => (Object.keys(problems).length ? {} : problems);

/** What is typed, what is wrong with it, and sending it. */
function useAddForm(page: Page<Products>) {
  const [fields, setFields] = useState(emptyFields);
  const [problems, setProblems] = useState<Problems>({});
  const choosing = useChoosing((added) =>
    setFields((before) => ({ ...before, photos: [...before.photos, ...added] })),
  );
  const { run, isPending, problem } = useAdding(page, fields, choosing.isPending);

  const onChange = (part: Partial<Fields>) => {
    setFields((before) => ({ ...before, ...part }));
    setProblems(forget);
  };
  const onType = useCallback((name: string, part: Partial<VariantFields>) => {
    setFields((before) => {
      const typed = { ...emptyVariant, ...before.variants[name], ...part };
      return { ...before, variants: { ...before.variants, [name]: typed } };
    });
    setProblems(forget);
  }, []);
  const submit = () => {
    const found = problemsOf(fields, ownerOf(page.data.products));
    setProblems(found);
    if (!Object.keys(found).length) run(fields);
  };
  const { currency } = page.store;
  const card: CardProps = { fields, problems, currency, disabled: isPending, onChange };
  const isWrong = Object.keys(problems).length > 0;
  const message = isWrong ? 'Not added yet. Correct what is marked.' : problem;
  const photos = {
    photos: fields.photos,
    choosing,
    problem: problems.photos,
    disabled: isPending,
    onRemove: (gone: Photo) => onChange({ photos: fields.photos.filter((one) => one !== gone) }),
  };
  return { card, photos, onType, submit, isPending, message };
}

function AddProduct(page: Page<Products>) {
  const { card, photos, onType, submit, isPending, message } = useAddForm(page);
  const { isPublished } = card.fields;
  const label = isPublished ? 'Add and publish' : 'Add as a draft';
  const isPreparing = photos.choosing.isPending;
  const bar = (
    <BottomBar>
      <ErrorText message={message} />
      <Button
        testID="product-add"
        label={isPreparing ? 'Preparing photos' : label}
        loading={isPending}
        disabled={page.isOutdated || isPreparing}
        onPress={submit}
      />
    </BottomBar>
  );
  return (
    <StoreScroll page={page} bar={bar}>
      <WhatItIs {...card} />
      <PhotosCard {...photos} />
      <Prices {...card} />
      <Options {...card} />
      <Stock {...card} onType={onType} />
      <Card title="In your store" icon="storefront-outline">
        <SwitchRow
          label="Publish it now"
          details="Customers do not see a draft"
          value={isPublished}
          disabled={card.disabled}
          onChange={(next) => card.onChange({ isPublished: next })}
        />
      </Card>
    </StoreScroll>
  );
}

/** A new product with its photos, prices, sizes and stock. */
export function AddProductScreen() {
  return (
    <StoreFrame title="Add product" parent="/products" read={readProducts}>
      {(page) => <AddProduct {...page} />}
    </StoreFrame>
  );
}
