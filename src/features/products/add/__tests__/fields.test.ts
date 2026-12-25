import {
  asHtml,
  emptyFields,
  type Fields,
  hasTooMany,
  problemsOf,
  productOf,
  variantNames,
} from '../fields';

const free = () => undefined;
const ring: Fields = { ...emptyFields, title: ' Pearl Ring ', price: '2,500' };
const inSizes = (values: string, more: Partial<Fields> = {}): Fields => ({
  ...ring,
  options: [{ name: 'Size', values }],
  ...more,
});

describe('what is wrong', () => {
  it('needs a name and a price, and nothing else', () => {
    expect(Object.keys(problemsOf(emptyFields, free))).toEqual(['title', 'price']);
    expect(problemsOf(ring, free)).toEqual({});
  });

  it.each([
    ['price', { price: '0' }],
    ['price', { price: 'about 20' }],
    ['was', { was: '2000' }],
    ['was', { was: 'x' }],
    ['cost', { cost: '-5' }],
    ['variant//stock', { variants: { '': { stock: '1.5', price: '', sku: '' } } }],
  ])('marks %s for %j', (field, typed) => {
    expect(Object.keys(problemsOf({ ...ring, ...typed }, free))).toEqual([field]);
  });

  it('marks an option without a name, without choices, or named twice', () => {
    const options = [
      { name: 'Size', values: 'S' },
      { name: ' ', values: 'M' },
      { name: 'Colour', values: ' , ' },
    ];
    expect(Object.keys(problemsOf({ ...ring, options }, free))).toEqual([
      'option/1/name',
      'option/2/values',
    ]);
    const twice = [options[0]!, { name: 'size', values: 'M' }];
    expect(Object.keys(problemsOf({ ...ring, options: twice }, free))).toEqual(['option/1/name']);
  });

  it('marks an SKU that another product or another variant has', () => {
    const variants = {
      S: { stock: '', price: '', sku: 'PR-1' },
      M: { stock: '', price: '', sku: 'pr-1 ' },
    };
    expect(problemsOf(inSizes('S, M', { variants }), free)).toEqual({
      'variant/M/sku': 'Another variant has this SKU',
    });
    const taken = (sku: string) => (sku === 'PR-1' ? 'Old Ring' : undefined);
    expect(problemsOf(inSizes('S', { variants }), taken)).toEqual({
      'variant/S/sku': 'Old Ring has this SKU already',
    });
  });

  it('refuses more variants than Shopify takes, without making them', () => {
    const many = Array.from({ length: 60 }, (_, index) => `v${index}`).join(',');
    const fields: Fields = {
      ...ring,
      options: ['A', 'B', 'C'].map((name) => ({ name, values: many })),
    };
    expect(hasTooMany(fields)).toBe(true);
    expect(variantNames(fields)).toEqual([]);
    expect(problemsOf(fields, free)).toHaveProperty('options');
  });
});

describe('what is sent', () => {
  it('has one variant without values for a product in one kind', () => {
    expect(productOf({ ...ring, was: '3000', cost: '900', tags: 'gift, Gift, new' })).toEqual({
      title: 'Pearl Ring',
      descriptionHtml: '',
      productType: '',
      tags: ['gift', 'new'],
      status: 'DRAFT',
      tracked: true,
      options: [],
      variants: [{ values: [], price: 2500, compareAtPrice: 3000, cost: 900, stock: 0, sku: '' }],
      media: [],
    });
  });

  it('has every combination, with what is typed for each', () => {
    const { options, variants } = productOf({
      ...inSizes('S, M, s'),
      was: '3000',
      options: [
        { name: 'Size', values: 'S, M, s' },
        { name: '', values: '' },
        { name: 'Colour', values: 'Gold' },
      ],
      variants: { 'M / Gold': { stock: '4', price: '3500', sku: 'PR-M' } },
    });
    expect(options).toEqual([
      { name: 'Size', values: ['S', 'M'] },
      { name: 'Colour', values: ['Gold'] },
    ]);
    expect(variants).toMatchObject([
      { values: ['S', 'Gold'], price: 2500, compareAtPrice: 3000, stock: 0 },
      // It costs more than the price before the sale, so it is not on sale.
      { values: ['M', 'Gold'], price: 3500, compareAtPrice: null, stock: 4, sku: 'PR-M' },
    ]);
  });

  it('leaves the stock out when it is not counted', () => {
    const variants = { '': { stock: '4', price: '', sku: '' } };
    const sent = productOf({ ...ring, isCounted: false, isPublished: true, variants });
    expect(sent).toMatchObject({ tracked: false, status: 'ACTIVE', variants: [{ stock: null }] });
  });

  it('keeps the lines of a description, and nothing in it becomes code', () => {
    expect(asHtml('Real pearl\nGold plated\n\n<b>1 & only</b> ')).toBe(
      '<p>Real pearl<br>Gold plated</p><p>&lt;b&gt;1 &amp; only&lt;/b&gt;</p>',
    );
    expect(asHtml('  ')).toBe('');
  });
});
