import replies from '../../../../tests/serverReplies.json';

import { costingReply, type CostDetails } from '../api';
import { priceQuestion } from '../priceWords';

const [ring] = costingReply.parse(replies.costing.body).rows;
const details = (more: Partial<CostDetails>): CostDetails => ({
  purchase: 900,
  packaging: 0,
  shipping: 0,
  extras: {},
  markup: null,
  note: '',
  applyPrice: true,
  price: 3500,
  ...more,
});

describe('the question before a new price', () => {
  it('says what it replaces for one variant', () => {
    const asked = priceQuestion({ ...ring!, compareAt: null }, details({}), 'PKR');
    expect(asked.text).toBe('Customers pay this from now on. It replaces Rs 2,999.');
  });

  it('says when the crossed-out price goes', () => {
    const onSale = { ...ring!, compareAt: 3999 };
    expect(priceQuestion(onSale, details({ compareAtPrice: null }), 'PKR').text).toBe(
      'Customers pay this from now on. It replaces Rs 2,999 and removes the crossed-out Rs 3,999.',
    );
    expect(priceQuestion(onSale, details({ compareAtPrice: 4199 }), 'PKR').text).toBe(
      'Customers pay this from now on, shown as reduced from Rs 4,199. It replaces Rs 2,999, reduced from Rs 3,999.',
    );
  });

  it('says it under the list of variants too', () => {
    const variants = [
      { title: 'Gold', price: 2999 },
      { title: 'Silver', price: 2499 },
    ];
    const onSale = { ...ring!, compareAt: 3999, variants };
    expect(priceQuestion(onSale, details({ compareAtPrice: null }), 'PKR').text).toBe(
      [
        'Both variants get this one price:',
        'Gold: Rs 2,999 now, Rs 3,500 after',
        'Silver: Rs 2,499 now, Rs 3,500 after',
        'It removes the crossed-out Rs 3,999.',
      ].join('\n'),
    );
  });
});
