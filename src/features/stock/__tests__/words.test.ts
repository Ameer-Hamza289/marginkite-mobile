import type { StockedProduct } from '../api';
import { bestSellers, byStock, lasts, leftOf, lowVariants, restockNote, toRestock } from '../words';

const product = (title: string, changes: Partial<StockedProduct> = {}): StockedProduct => ({
  id: title,
  title,
  image: null,
  tracked: true,
  inStock: 50,
  sold30: 10,
  daysLeft: 150,
  variants: [],
  ...changes,
});
const titles = (products: StockedProduct[]) => products.map(({ title }) => title);

it('puts what is out first, then what runs out soonest', () => {
  const products = [
    product('plenty'),
    product('few, unsold', { inStock: 2, sold30: 0, daysLeft: null }),
    product('a week left', { inStock: 40, daysLeft: 7 }),
    product('out', { inStock: 0, daysLeft: 0 }),
    product('sold more than there were', { inStock: -2, daysLeft: null }),
    product('not counted', { tracked: false, inStock: null, daysLeft: null }),
    product('two days left', { inStock: 3, daysLeft: 2 }),
  ];
  expect(titles(toRestock(products))).toEqual([
    'out',
    'sold more than there were',
    'two days left',
    'a week left',
    'few, unsold',
  ]);
});

it('lists the fewest first and what is not counted last', () => {
  const products = [
    product('not counted', { tracked: false, inStock: null }),
    product('many'),
    product('one', { inStock: 1 }),
  ];
  expect(titles(byStock(products))).toEqual(['one', 'many', 'not counted']);
});

it('leaves out of the best sellers what nobody bought', () => {
  const products = [
    product('few'),
    product('none', { sold30: 0 }),
    product('most', { sold30: 30 }),
  ];
  expect(titles(bestSellers(products))).toEqual(['most', 'few']);
});

it.each([
  [{ tracked: true, inStock: 4 }, '4 left'],
  [{ tracked: true, inStock: 0 }, 'Out of stock'],
  [{ tracked: true, inStock: -3 }, 'Oversold by 3'],
  [{ tracked: true, inStock: 1200 }, '1,200 left'],
  [{ tracked: true, inStock: -1500 }, 'Oversold by 1,500'],
  [{ tracked: false, inStock: null }, 'Not counted'],
])('says how many are left: %j', (counted, text) => {
  expect(leftOf(counted)).toBe(text);
});

it.each([
  [0, 'Lasts less than a day'],
  [1, 'Lasts about 1 day'],
  [6, 'Lasts about 6 days'],
  [null, undefined],
])('says how long it lasts: %s', (daysLeft, text) => {
  expect(lasts({ tracked: true, inStock: 5, daysLeft })).toBe(text);
});

it('names the sizes that run low, but not a product without sizes', () => {
  const size = { sku: '', tracked: true, sold30: 0, daysLeft: null };
  const variants = [
    { ...size, title: 'Gold', qty: 11 },
    { ...size, title: 'Silver', qty: 2 },
    { ...size, title: '', qty: 0 },
  ];
  expect(lowVariants(product('ring', { variants }))).toEqual(['Silver: 2']);
});

it('names three such sizes at most', () => {
  const variants = ['XS', 'S', 'M', 'L', 'XL'].map((title) => ({
    title,
    sku: '',
    qty: 0,
    tracked: true,
    sold30: 0,
    daysLeft: null,
  }));
  expect(lowVariants(product('shirt', { variants }))).toEqual(['XS: 0', 'S: 0', 'M: 0', '2 more']);
});

it('does not say how long something lasts that is not counted', () => {
  expect(lasts({ tracked: false, inStock: 5, daysLeft: 5 })).toBeUndefined();
});

// Its colour alone would be lost on a colour-blind owner and on a screen reader.
it.each([
  ['a few left, nothing sold lately', { inStock: 3, daysLeft: null }, 'Running low'],
  ['a few days left', { inStock: 3, daysLeft: 2 }, 'Lasts about 2 days'],
  ['plenty', { inStock: 50, daysLeft: null }, undefined],
  ['out, which its figure says', { inStock: 0, daysLeft: null }, undefined],
])('says in words when it runs low: %s', (_, left, text) => {
  expect(restockNote({ tracked: true, ...left })).toBe(text);
});
