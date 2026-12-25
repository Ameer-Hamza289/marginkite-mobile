// EasyPost's side: two carriers with a price, and the label that is bought from one of them.

const rates = [
  {
    id: 'rate_1',
    carrier: 'USPS',
    service: 'Ground',
    rate: '7.42',
    currency: 'USD',
    delivery_days: 5,
  },
  {
    id: 'rate_2',
    carrier: 'UPS',
    service: 'Express',
    rate: '31.00',
    currency: 'USD',
    delivery_days: 1,
  },
];

/** Answers POST /v2/shipments, its /buy, and the list of labels bought before (none). */
module.exports.answer = function answerEasypost(path, body) {
  if (path.endsWith('/buy')) {
    return {
      id: 'shp_1',
      tracking_code: 'EP-100001',
      selected_rate: rates.find(({ id }) => id === body.rate.id),
      postage_label: { label_pdf_url: 'https://example.com/label.pdf' },
      tracker: { public_url: 'https://example.com/track' },
    };
  }
  return body ? { id: 'shp_1', rates, messages: [] } : { shipments: [], has_more: false };
};
