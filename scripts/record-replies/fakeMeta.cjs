// Meta's side: an ad account with one campaign that sells and one that only costs money.

const campaigns = [
  { id: '1201', name: 'Eid rings', status: 'ACTIVE', spend: 900, purchases: 3 },
  { id: '1202', name: 'Watches', status: 'PAUSED', spend: 600, purchases: 0 },
];

const sum = (key) => campaigns.reduce((total, campaign) => total + campaign[key], 0);

/** What Meta says about some ads: every number is text, and events are lists. */
const insight = ({ spend, purchases }) => ({
  spend: String(spend),
  impressions: '20000',
  reach: '12000',
  clicks: '420',
  inline_link_clicks: '300',
  actions: [
    { action_type: 'landing_page_view', value: '240' },
    { action_type: 'omni_add_to_cart', value: '30' },
    { action_type: 'omni_initiated_checkout', value: '12' },
    { action_type: 'omni_purchase', value: String(purchases) },
  ],
  action_values: [{ action_type: 'omni_purchase', value: String(purchases * 2500) }],
});

const wholeAccount = () => insight({ spend: sum('spend'), purchases: sum('purchases') });

function insights(asked) {
  if (asked.get('level') === 'campaign') {
    return campaigns.map((campaign) => ({
      campaign_id: campaign.id,
      campaign_name: campaign.name,
      ...insight(campaign),
    }));
  }
  // The last day or month is enough: the server adds the others up as nothing.
  return [{ ...wholeAccount(), date_start: JSON.parse(asked.get('time_range')).until }];
}

/** Answers GET /v23.0/act_1234567890, its /insights and its /campaigns. */
module.exports.answer = function answerMeta(path, asked) {
  if (path.endsWith('/insights')) return { data: insights(asked) };
  if (path.endsWith('/campaigns')) {
    return { data: campaigns.map(({ id, status }) => ({ id, effective_status: status })) };
  }
  return { id: 'act_1234567890', name: 'Phone shop ads', currency: 'PKR', account_status: 1 };
};
