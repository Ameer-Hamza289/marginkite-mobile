import { emptyFields, type Fields } from '../fields';
import { type Known, readNewOrder } from '../newOrder';
import { findProducts, type Product, withQuantity } from '../products';

const product = (id: string, price: number, more: Partial<Product> = {}): Product => ({
  variantId: id,
  title: `Product ${id}`,
  price,
  sku: `SKU-${id}`,
  stock: null,
  ...more,
});
const filled: Fields = {
  ...emptyFields,
  name: ' Sana Iqbal ',
  phone: '0300 1234567',
  address: 'House 12, Street 4',
  city: 'Lahore',
  lines: [
    { product: product('1', 1500), quantity: 2 },
    { product: product('2', 1000), quantity: 1 },
  ],
  shipping: '200',
};
const known: Known = {
  codes: [
    { code: 'EID10', kind: 'percent', value: 10, allItems: true },
    { code: 'FREESHIP', kind: 'shipping', value: 0, allItems: true },
  ],
  inWords: (amount) => `Rs ${amount}`,
};
const read = (changes: Partial<Fields>, more: Partial<Known> = {}) =>
  readNewOrder({ ...filled, ...changes }, { ...known, ...more });

describe('the figures of a new order, which are the server’s', () => {
  // The same examples as the server's own test (test/neworder.test.js).
  it.each<[string, Partial<Fields>, { discount: number; total: number; collects: number }]>([
    ['cash on delivery', {}, { discount: 0, total: 4200, collects: 4200 }],
    [
      'a percentage, paid in full',
      { code: 'eid10', payment: 'full' },
      { discount: 400, total: 3800, collects: 0 },
    ],
    [
      'an amount of an unknown code, part paid',
      {
        code: 'FLAT500',
        discountKind: 'amount',
        discountValue: '500',
        payment: 'part',
        paid: '1,000',
      },
      { discount: 500, total: 3700, collects: 2700 },
    ],
    ['free shipping', { code: 'FREESHIP' }, { discount: 200, total: 4000, collects: 4000 }],
    [
      'more off than the products cost',
      { code: 'ALL', discountKind: 'amount', discountValue: '9000' },
      { discount: 4000, total: 200, collects: 200 },
    ],
  ])('%s', (_, changes, { discount, total, collects }) => {
    expect(read(changes)).toMatchObject({ totals: { discount, total }, collects });
  });
});

describe('reading a new order', () => {
  it.each<[string, Partial<Fields>, object]>([
    ['no name', { name: ' ' }, { name: expect.any(String) }],
    ['a short phone number', { phone: '0300 123' }, { phone: expect.any(String) }],
    ['half an email address', { email: 'sana@' }, { email: expect.any(String) }],
    ['a short address', { address: 'House' }, { address: expect.any(String) }],
    ['no city', { city: '' }, { city: 'Enter the city' }],
    ['no products', { lines: [] }, { lines: 'Add a product' }],
    ['a code without an amount', { code: 'X' }, { discountValue: expect.any(String) }],
    [
      'more than all of it off',
      { code: 'X', discountValue: '101' },
      { discountValue: expect.any(String) },
    ],
    ['shipping that is no amount', { shipping: '1,5' }, { shipping: expect.any(String) }],
    ['part paid without an amount', { payment: 'part' }, { paid: expect.any(String) }],
    ['part paid with all of it', { payment: 'part', paid: '4200' }, { paid: expect.any(String) }],
    ['more paid than it costs', { payment: 'part', paid: '9999' }, { paid: expect.any(String) }],
  ])('names %s as the only problem', (_, changes, problems) => {
    expect(read(changes)).toEqual({ problems });
  });

  it('takes only a city of the courier that gets the parcel', () => {
    const courier = { id: 'postex', name: 'PostEx' };

    expect(read({ city: 'Lahor' }, { courier })).toEqual({
      problems: { city: 'Pick a city that PostEx delivers to' },
    });
    expect(read({ city: 'lahore' }, { courier, courierCity: 'Lahore' })).toMatchObject({
      order: { book: true, courier: 'postex', cityName: 'Lahore' },
    });
  });

  it('emails nobody without an address, whatever the switch says', () => {
    expect(read({ emailCustomer: true })).toMatchObject({ order: { notify: false } });
  });
});

describe('products', () => {
  const ring = product('1', 100, { title: 'Pearl Ring (Gold)' });
  const watch = product('2', 100, { title: 'Pearl Watch' });

  it('are found by words of their name in any order, or by SKU', () => {
    expect(findProducts([ring, watch], 'gold pearl')).toEqual([ring]);
    expect(findProducts([ring, watch], 'sku-2')).toEqual([watch]);
    expect(findProducts([ring, watch], ' ')).toEqual([]);
  });

  it('are taken out when none is left, and never go past what the server takes', () => {
    const lines = withQuantity([], ring, 1);

    expect(withQuantity(lines, ring, 0)).toEqual([]);
    expect(withQuantity(lines, ring, 5000)).toEqual([{ product: ring, quantity: 999 }]);
  });
});
