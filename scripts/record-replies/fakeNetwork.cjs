// Loaded into the real MarginKite server before it starts. All of the server's own code runs; only what it
// asks Shopify, Meta, PostEx and EasyPost is answered here. A call to anywhere else fails, so nothing leaves this computer.
const https = require('node:https');
const path = require('node:path');

const shopify = require('./fakeShopify.cjs');
const postex = require('./fakePostex.cjs');
const easypost = require('./fakeEasypost.cjs');
const meta = require('./fakeMeta.cjs');

let postexIsDown = false;

globalThis.fetch = async (url, { body } = {}) => {
  const { hostname, pathname, searchParams } = new URL(url);
  const asked = body && JSON.parse(body);
  if (hostname === 'phone-shop.myshopify.com') return Response.json(shopify.answer(asked));
  if (hostname === 'api.postex.pk' && !postexIsDown) {
    return Response.json(postex.answer(pathname, asked));
  }
  if (hostname === 'graph.facebook.com') return Response.json(meta.answer(pathname, searchParams));
  if (hostname === 'api.easypost.com') return Response.json(easypost.answer(pathname, asked));
  throw new Error(`${hostname} did not answer`);
};
https.request = () => {
  throw new Error('The recorder makes no calls to the internet');
};

// TCS is only there so that the store has two couriers to choose from; nothing is booked with it. It does
// not use fetch, so these few functions are replaced instead.
const { tcs } = require(path.join(process.env.MARGINKITE_SERVER, 'lib', 'couriers')).ADAPTERS;
tcs.configured = () => true;
tcs.cities = async () => ['Karachi', 'Lahore'];
tcs.recentShipments = async () => [];
tcs.fetchOrders = async () => [];

// What the recorder asks for between two requests.
const events = {
  failDelivery: postex.failDelivery,
  forgetParcel: postex.forgetParcel,
  payInPart: postex.payInPart,
  failToFulfill: shopify.failToFulfill,
  postexDown() {
    postexIsDown = true;
  },
  postexUp() {
    postexIsDown = false;
  },
};
process.on('message', (name) => {
  events[name]();
  process.send('done');
});
