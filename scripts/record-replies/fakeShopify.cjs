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

const product = {
  id: 'gid://shopify/Product/10',
  title: 'Pearl Ring',
  productType: 'Rings',
  status: 'ACTIVE',
  totalInventory: 9,
  tracksInventory: true,
  featuredMedia: { preview: { image: { url: 'https://cdn.shopify.com/ring.jpg' } } },
  variants: {
    nodes: [
      {
        id: 'gid://shopify/ProductVariant/1',
        title: 'Gold',
        price: '2500.00',
        sku: 'RING-G',
        inventoryQuantity: 9,
        inventoryItem: { id: 'gid://shopify/InventoryItem/1', tracked: true, unitCost: null },
      },
    ],
  },
};

const discountCode = {
  id: 'gid://shopify/DiscountCodeNode/1',
  codeDiscount: {
    __typename: 'DiscountCodeBasic',
    title: 'Eid',
    summary: '10% off entire order',
    codes: { nodes: [{ code: 'EID10' }] },
    customerGets: {
      value: { __typename: 'DiscountPercentage', percentage: 0.1 },
      items: { __typename: 'AllDiscountItems', allItems: true },
    },
  },
};

/** The one order becomes the new one: the recorder is done with it by then. */
function createOrder({ order: sent }) {
  const total = sent.lineItems.reduce(
    (sum, { priceSet, quantity }) => sum + amountOf(priceSet) * quantity,
    0,
  );
  Object.assign(order, {
    name: `#${Number(order.name.slice(1)) + 1}`,
    cancelledAt: null,
    tags: sent.tags,
    totalOutstandingSet: money(total),
    currentTotalPriceSet: money(total),
    totalPriceSet: money(total),
    transactions: [],
    fulfillments: [],
    fulfillmentOrders: { nodes: [{ id: 'gid://shopify/FulfillmentOrder/2', status: 'OPEN' }] },
    displayFulfillmentStatus: 'UNFULFILLED',
  });
  return { orderCreate: { order, userErrors: [] } };
}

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
  productUpdate({ p }) {
    product.status = p.status;
  },
  productVariantsBulkUpdate({ v: [{ price, compareAtPrice, inventoryItem }] }) {
    const [variant] = product.variants.nodes;
    Object.assign(variant, price === undefined ? {} : { price, compareAtPrice });
    if (inventoryItem?.sku) variant.sku = inventoryItem.sku;
    if (inventoryItem?.cost) variant.inventoryItem.unitCost = { amount: inventoryItem.cost };
  },
  inventorySetQuantities({ input }) {
    product.variants.nodes[0].inventoryQuantity = input.quantities[0].quantity;
    product.totalInventory = input.quantities[0].quantity;
  },
  orderCancel() {
    order.cancelledAt = new Date().toISOString();
  },
};

/** The same product with everything its own page shows. */
const wholeProduct = () => ({
  ...product,
  handle: 'pearl-ring',
  vendor: 'Phone Shop',
  tags: [],
  descriptionHtml: '<p>A ring.</p>',
  onlineStoreUrl: null,
  seo: null,
  collections: { nodes: [] },
  media: {
    nodes: [
      { id: 'gid://shopify/MediaImage/1', mediaContentType: 'IMAGE', ...product.featuredMedia },
    ],
  },
  options: [{ id: '1', name: 'Colour', position: 1, optionValues: [{ id: '1', name: 'Gold' }] }],
  variants: {
    pageInfo: { hasNextPage: false },
    nodes: product.variants.nodes.map((variant) => ({
      ...variant,
      position: 1,
      taxable: true,
      inventoryPolicy: 'DENY',
      barcodes: { nodes: [] },
      selectedOptions: [{ name: 'Colour', value: 'Gold' }],
      inventoryItem: {
        ...variant.inventoryItem,
        measurement: null,
        inventoryLevel: { quantities: [{ quantity: variant.inventoryQuantity }] },
      },
    })),
  },
});

const lastPage = (nodes) => ({ nodes, pageInfo: { hasNextPage: false, endCursor: null } });

const shop = { name: 'Phone Shop', currencyCode: 'PKR', ianaTimezone: 'Asia/Karachi' };

/** Answers one GraphQL request. What is not listed here gets an error, as a wrong query would. */
module.exports.answer = function answerShopify({ query, variables }) {
  if (query.includes('orderCreate(')) return { data: createOrder(variables) };
  if (query.includes('productSet(')) {
    const { title, status, variants } = variables.input;
    const isWhole = title && variants.length === 2 && variants.every(({ price }) => price);
    const added = { id: 'gid://shopify/Product/11', title, handle: 'moon-ring', status };
    const userErrors = isWhole ? [] : [{ field: null, message: 'A part is missing' }];
    return { data: { productSet: { product: added, userErrors } } };
  }
  const change = Object.keys(changes).find((name) => query.includes(`${name}(`));
  if (change) {
    const refusal = changes[change](variables);
    const userErrors = refusal ? [{ field: null, message: refusal }] : [];
    const fulfillment = { id: 'gid://shopify/Fulfillment/1', status: 'SUCCESS' };
    return { data: { [change]: { fulfillment, userErrors, orderCancelUserErrors: [] } } };
  }
  if (query.includes('product(id:')) {
    const admin = { weightUnit: 'KILOGRAMS', myshopifyDomain: 'phone-shop.myshopify.com' };
    return { data: { shop: admin, product: wholeProduct() } };
  }
  if (query.includes('locations(')) {
    const location = { id: 'gid://shopify/Location/1', name: 'Shop', isActive: true };
    return { data: { locations: { nodes: [location] } } };
  }
  if (query.includes('order(id:')) return { data: { order } };
  if (query.includes('orders(')) return { data: { orders: lastPage([order]) } };
  if (query.includes('products(')) return { data: { products: lastPage([product]) } };
  if (query.includes('currentAppInstallation')) {
    const accessScopes = [{ handle: 'read_discounts' }];
    return { data: { currentAppInstallation: { accessScopes } } };
  }
  if (query.includes('codeDiscountNodes')) {
    return { data: { codeDiscountNodes: { nodes: [discountCode] } } };
  }
  if (query.includes('shop {')) return { data: { shop } };
  return { errors: [{ message: 'The recorder does not answer this query' }] };
};

module.exports.failToFulfill = function failToFulfill() {
  failsToFulfill = true;
};
