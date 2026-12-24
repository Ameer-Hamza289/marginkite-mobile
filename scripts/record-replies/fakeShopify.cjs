// Shopify's side: one order, in the form Shopify sends it, and the changes MarginKite can ask for.

const money = (amount) => ({ shopMoney: { amount: amount.toFixed(2) } });
const amountOf = (set) => Number(set.shopMoney.amount);

const order = {
  id: 'gid://shopify/Order/5001',
  name: '#1042',
  createdAt: new Date().toISOString(),
  cancelledAt: null,
  cancelReason: null,
  closed: false,
  tags: [],
  note: '',
  phone: null,
  email: null,
  currencyCode: 'PKR',
  displayFinancialStatus: 'PENDING',
  displayFulfillmentStatus: 'UNFULFILLED',
  paymentGatewayNames: ['Cash on Delivery (COD)'],
  totalOutstandingSet: money(4500),
  currentTotalPriceSet: money(4500),
  totalPriceSet: money(4500),
  totalDiscountsSet: money(500),
  discountApplications: {
    nodes: [
      {
        __typename: 'DiscountCodeApplication',
        code: 'ADVANCE10',
        targetType: 'LINE_ITEM',
        value: { percentage: 10 },
      },
    ],
  },
  totalWeight: 500,
  // Misspelled and too short, so that the server has something to say about it.
  shippingAddress: {
    name: 'Ayesha Khan',
    firstName: 'Ayesha',
    lastName: 'Khan',
    address1: 'Model',
    address2: '',
    city: 'Lahor Cant',
    province: 'Punjab',
    provinceCode: 'PB',
    zip: '',
    countryCodeV2: 'PK',
    phone: '03990000001',
  },
  transactions: [],
  customer: { displayName: 'Ayesha Khan', numberOfOrders: 1, defaultPhoneNumber: null },
  sourceName: 'web',
  customerJourneySummary: null,
  lineItems: {
    nodes: [
      {
        title: 'Pearl Watch',
        quantity: 1,
        sku: 'PW1',
        variantTitle: 'Gold',
        image: null,
        originalUnitPriceSet: money(5000),
        originalTotalSet: money(5000),
        discountAllocations: [
          { discountApplication: { code: 'ADVANCE10' }, allocatedAmountSet: money(500) },
        ],
      },
    ],
  },
  fulfillmentOrders: { nodes: [{ id: 'gid://shopify/FulfillmentOrder/1', status: 'OPEN' }] },
  fulfillments: [],
};

let failsToFulfill = false;

/** Each makes one change. What it returns is the reason Shopify gives for refusing. */
const changes = {
  tagsAdd({ tags }) {
    order.tags = [...new Set([...order.tags, ...tags])];
  },
  tagsRemove({ tags }) {
    order.tags = order.tags.filter((tag) => !tags.includes(tag));
  },
  orderCreateManualPayment({ amount, method }) {
    const unpaid = amountOf(order.totalOutstandingSet);
    const paid = amount ? Number(amount.amount) : unpaid;
    order.totalOutstandingSet = money(unpaid - paid);
    order.transactions.push({
      kind: 'SALE',
      status: 'SUCCESS',
      gateway: method,
      amountSet: money(paid),
    });
  },
  orderUpdate({ input }) {
    const { countryCode, ...address } = input.shippingAddress;
    Object.assign(order.shippingAddress, address, { countryCodeV2: countryCode });
  },
  fulfillmentCreate({ f }) {
    if (failsToFulfill) {
      failsToFulfill = false;
      return 'The fulfillment order is on hold';
    }
    order.fulfillments = [
      {
        id: 'gid://shopify/Fulfillment/1',
        status: 'SUCCESS',
        createdAt: new Date().toISOString(),
        trackingInfo: [f.trackingInfo],
      },
    ];
    order.fulfillmentOrders.nodes[0].status = 'CLOSED';
    order.displayFulfillmentStatus = 'FULFILLED';
    return undefined;
  },
  fulfillmentTrackingInfoUpdate({ t }) {
    order.fulfillments[0].trackingInfo = [t];
  },
  orderCancel() {
    order.cancelledAt = new Date().toISOString();
  },
};

const lastPage = (nodes) => ({ nodes, pageInfo: { hasNextPage: false, endCursor: null } });

const shop = { name: 'Phone Shop', currencyCode: 'PKR', ianaTimezone: 'Asia/Karachi' };

/** Answers one GraphQL request. What is not listed here gets an error, as a wrong query would. */
module.exports.answer = function answerShopify({ query, variables }) {
  const change = Object.keys(changes).find((name) => query.includes(`${name}(`));
  if (change) {
    const refusal = changes[change](variables);
    const userErrors = refusal ? [{ field: null, message: refusal }] : [];
    const fulfillment = { id: 'gid://shopify/Fulfillment/1', status: 'SUCCESS' };
    return { data: { [change]: { fulfillment, userErrors, orderCancelUserErrors: [] } } };
  }
  if (query.includes('order(id:')) return { data: { order } };
  if (query.includes('orders(')) return { data: { orders: lastPage([order]) } };
  if (query.includes('products(')) return { data: { products: lastPage([]) } };
  if (query.includes('shop {')) return { data: { shop } };
  return { errors: [{ message: 'The recorder does not answer this query' }] };
};

module.exports.failToFulfill = function failToFulfill() {
  failsToFulfill = true;
};
