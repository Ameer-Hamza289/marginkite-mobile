import { useState } from 'react';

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
  type Fields,
  type Photo,
  type Problems,
  problemsOf,
  productOf,
} from './fields';
import { Options, Stock } from './kinds';
import { PhotosCard } from './PhotosCard';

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

function useAdding(page: Page<Products>, fields: Fields) {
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
    ifUnclear: 'Look for it in the list of products before you try again.',
    isFilledIn: isFilledIn(fields),
  });
}

/** What is typed, what is wrong with it, and sending it. */
function useAddForm(page: Page<Products>) {
  const [fields, setFields] = useState(emptyFields);
  const [problems, setProblems] = useState<Problems>({});
  const { run, isPending, problem } = useAdding(page, fields);

  const onChange = (part: Partial<Fields>) => {
    setFields((before) => ({ ...before, ...part }));
    setProblems({});
  };
  const submit = () => {
    const found = problemsOf(fields, ownerOf(page.data.products));
    setProblems(found);
    if (!Object.keys(found).length) run(fields);
  };
  const card: CardProps = { fields, problems, currency: page.store.currency, onChange };
  const isWrong = Object.keys(problems).length > 0;
  const message = isWrong ? 'Not added yet. Correct what is marked.' : problem;
  // Choosing photos takes a while, in which more can be typed.
  const photos = {
    photos: fields.photos,
    disabled: isPending,
    onAdd: (added: Photo[]) =>
      setFields((before) => ({ ...before, photos: [...before.photos, ...added] })),
    onRemove: (gone: Photo) =>
      setFields((before) => ({
        ...before,
        photos: before.photos.filter((photo) => photo !== gone),
      })),
  };
  return { card, photos, submit, isPending, message };
}

function AddProduct(page: Page<Products>) {
  const { card, photos, submit, isPending, message } = useAddForm(page);
  const { isPublished } = card.fields;
  const bar = (
    <BottomBar>
      <ErrorText message={message} />
      <Button
        testID="product-add"
        label={isPublished ? 'Add and publish' : 'Add as a draft'}
        loading={isPending}
        disabled={page.isOutdated}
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
      <Stock {...card} />
      <Card title="In your store" icon="storefront-outline">
        <SwitchRow
          label="Publish it now"
          details="Otherwise it stays a draft that only you see"
          value={isPublished}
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
