import replies from '../../../../tests/serverReplies.json';

import { costingReply } from '../api';
import { fieldsOf, problemsOf } from '../fields';

const costing = costingReply.parse(replies.costing.body);
const ring = costing.rows[0]!;
const noSku = { ...ring, sku: null, key: 'p:10', item: null, calc: null };

describe('an SKU typed for a product without one', () => {
  it('is taken whatever its case in Shopify', () => {
    const taken = { ...costing, skus: ['rss010'] };
    const fields = { ...fieldsOf(noSku, taken), sku: 'RSS010', purchase: '900' };
    expect(problemsOf(fields, noSku, taken).sku).toBe('RSS010 is already used. Enter another one');
  });
});
