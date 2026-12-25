import replies from '../../../../tests/serverReplies.json';

import { costingReply, type Rules } from '../api';
import { categoryOf, type Costs, extrasOf, nextSku, priceFor } from '../price';

const costing = costingReply.parse(replies.costing.body);
const { rules } = costing;
const costs = (purchase: number, more: Partial<Costs> = {}): Costs => ({
  purchase,
  packaging: 0,
  shipping: 0,
  extras: {},
  markup: null,
  ...more,
});

describe('the price a product needs', () => {
  it.each([
    ['with decimals and an own cost', costing],
    [
      'with its own markup and a cost taken out',
      costingReply.parse(replies['costing with its own markup'].body),
    ],
  ])('is the same as the one the server worked out: %s', (_, { rows, rules }) => {
    const { item, calc } = rows.find((row) => row.calc)!;
    const { total, markup, price, compareAt } = priceFor(
      { ...item!, extras: extrasOf(item!, rules) },
      rules,
    );
    expect({ total, markup, price, compareAt }).toEqual({
      total: calc!.total,
      markup: calc!.markup,
      price: calc!.price,
      compareAt: calc!.compareAt,
    });
  });

  it.each([
    // 2.5 times: 2,500 is exactly a hundred, 2,525 is not yet 30 above it, 2,530 is.
    [1000, 2499],
    [1010, 2499],
    [1012, 2599],
    [1, 99],
  ])('ends in 99: %d', (purchase, price) => {
    expect(priceFor(costs(purchase), rules).price).toBe(price);
  });

  it('goes by the total cost, limit included', () => {
    expect(priceFor(costs(1700), rules).markup).toBe(2.5);
    expect(priceFor(costs(1700.01), rules).markup).toBe(2);
    expect(priceFor(costs(9000), rules).markup).toBe(1.8);
    expect(priceFor(costs(9000, { markup: 3 }), rules).markup).toBe(3);
  });

  it('leaves out a cost that the rules no longer name', () => {
    expect(priceFor(costs(1000, { extras: { gone: 500 } }), rules).total).toBe(1000);
  });

  it('never rounds down below what it costs', () => {
    // 1,420 × 1 would round down to 1,399.
    expect(priceFor(costs(1420, { markup: 1 }), rules)).toMatchObject({ price: 1499 });
    expect(priceFor(costs(1499, { markup: 1 }), rules)).toMatchObject({ price: 1499 });
  });

  it('never rounds the crossed-out price down to the price or below', () => {
    // 400 × 2.5 is 1,000, so 999; 999 and 10 percent is 1,098.90, which would round down to 999.
    const upAt99 = { ...rules, roundCutoff: 99, comparePct: 10 };
    expect(priceFor(costs(400), upAt99)).toMatchObject({ price: 999, compareAt: 1099 });
  });

  it('has no crossed-out price when the store wants none', () => {
    expect(priceFor(costs(1000), { ...rules, comparePct: 0 }).compareAt).toBeNull();
  });
});

describe('the costs of the store itself', () => {
  const withCard: Rules = {
    ...rules,
    costFields: [
      { key: 'card', label: 'Card', lostOnReturn: true },
      { key: 'box', label: 'Box', lostOnReturn: false },
    ],
  };

  it('are read from where the card was kept before, and are nothing where not saved', () => {
    expect(extrasOf({ card: 100 }, withCard)).toEqual({ card: 100, box: 0 });
    expect(extrasOf({ card: 100, extras: { card: 0, box: 5 } }, withCard)).toEqual({
      card: 0,
      box: 5,
    });
  });
});

describe('the kind of a product', () => {
  const [first, second] = rules.categories;

  it('is told by its SKU before its type', () => {
    expect(categoryOf({ sku: `${first!.prefix}001`, type: second!.type }, rules)).toBe(first);
    expect(categoryOf({ sku: 'ZZZ1', type: second!.type.toLowerCase() }, rules)?.type).toBe(
      second!.type,
    );
    const ring = { ...first!, prefix: 'RING' };
    const longer = { ...rules, categories: [{ ...first!, prefix: 'RI' }, ring] };
    expect(categoryOf({ sku: 'RING001' }, longer)).toBe(ring);
    expect(categoryOf({ sku: null, type: null }, rules)).toBeUndefined();
  });
});

describe('the next SKU', () => {
  it.each([
    [[], 'RNG001'],
    [['RNG009', 'BRC020', 'RNG-3', 'rng004'], 'RNG010'],
    [['RNG0999'], 'RNG1000'],
  ])('follows the highest: %j', (taken, next) => {
    expect(nextSku('RNG', taken)).toBe(next);
  });
});
