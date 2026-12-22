// Loaded into the real MarginKite server before it starts. Only what lies outside the server is replaced:
// Shopify, which has one order, and two couriers: PostEx, which has the parcels booked for it, and TCS.
const path = require('node:path');

const server = (file) => require(path.join(process.env.MARGINKITE_SERVER, 'lib', file));
const shopify = server('shopify');
const { postex, tcs } = server('couriers').ADAPTERS;
const sampleOrders = server('demo-ops').opsOrders;

// Until it is connected, the store shows the server's own sample orders.
let connected = false;
let couriersDown = false;
let order;
const parcels = [];

function connect() {
  connected = true;
  order = sampleOrders(30).find(
    (o) => !o.cancelled && !o.fulfillments.length && o.outstanding > 1000,
  );
  order.tags = [];
  order.openFulfillmentOrders = ['gid://shopify/FulfillmentOrder/1'];
  order.address = { ...order.address, address1: 'House 12, Street 4', city: 'Lahore' };
}

const asSample = (name) => {
  const real = shopify[name];
  return (fake) => {
    shopify[name] = async (...args) => (connected ? fake(...args) : real(...args));
  };
};

shopify.configured = () => connected;
asSample('opsOrders')(() => [structuredClone(order)]);
asSample('opsOrder')(() => structuredClone(order));
shopify.addTags = async (_, tags) => void order.tags.push(...tags);
shopify.removeTags = async (_, tags) => {
  order.tags = order.tags.filter((tag) => !tags.includes(tag));
};
shopify.recordPayment = async (_, { amount = order.outstanding }) => {
  order.outstanding -= amount;
  order.shopifyOutstanding = order.outstanding;
  order.advance = (order.advance ?? 0) + amount;
  order.shopifyAdvance = order.advance;
};
shopify.updateShippingAddress = async (_, before, address) => {
  order.address = { ...before, ...address };
};
shopify.fulfill = async (_, { tracking }) => {
  order.fulfillments = [
    { id: 'gid://shopify/Fulfillment/1', status: 'SUCCESS', tracking: [tracking] },
  ];
  order.openFulfillmentOrders = [];
  order.fulfillmentStatus = 'FULFILLED';
};
shopify.updateTracking = async (_, { tracking }) => {
  order.fulfillments[0].tracking = [tracking];
};
shopify.cancel = async () => {
  order.cancelled = true;
  return true;
};

const parcelOf = (tracking) => parcels.find((parcel) => parcel.tracking === tracking);
const setStatus = (parcel, status) => {
  Object.assign(parcel, { status, group: postex.groupStatus(status) });
  parcel.history.push({ message: status, at: new Date().toISOString() });
};

const cities = async () => {
  if (couriersDown) throw new Error('The courier did not answer');
  return ['Karachi', 'Lahore', 'Raiwind'];
};

tcs.configured = () => connected;
tcs.cities = cities;
tcs.recentShipments = async () => [];

postex.configured = () => connected;
postex.cities = cities;
postex.defaultPickupCode = async () => '001';
postex.recentShipments = async () => parcels.map(({ history, ...parcel }) => parcel);
postex.book = async ({ invoicePayment, cityName }) => {
  const parcel = {
    tracking: `PX-${parcels.length + 1}`,
    ref: order.num,
    refRaw: order.name,
    amount: invoicePayment,
    city: cityName,
    date: new Date().toISOString(),
    history: [],
  };
  setStatus(parcel, 'Unbooked');
  parcels.push(parcel);
  return { tracking: parcel.tracking };
};
postex.cancel = async (tracking) => setStatus(parcelOf(tracking), 'Cancelled');
postex.track = async (tracking) => {
  if (couriersDown) throw new Error('The courier did not answer');
  return structuredClone(parcelOf(tracking));
};
postex.saveAdvice = async () => 'Saved';
postex.adviceHistory = async () => [];

function failDelivery() {
  const parcel = parcels.at(-1);
  setStatus(parcel, 'Attempt Made: CNA (Consignee Not Available)');
  setStatus(parcel, 'Delivery Under Review');
}

// What the recorder asks for between two requests.
const events = {
  connect,
  failDelivery,
  couriersDown: () => void (couriersDown = true),
  couriersUp: () => void (couriersDown = false),
};
process.on('message', (name) => {
  events[name]();
  process.send('done');
});
