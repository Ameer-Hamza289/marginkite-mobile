// PostEx's side: the parcels booked with it, in the form PostEx sends them.

const parcels = [];

const find = (tracking) => parcels.find((parcel) => parcel.trackingNumber === tracking);

function setStatus(parcel, status) {
  parcel.transactionStatus = status;
  parcel.transactionStatusHistory.push({
    transactionStatusMessageCode: '0001',
    transactionStatusMessage: status,
    updatedAt: new Date().toISOString(),
  });
}

function book({ orderRefNumber, invoicePayment, cityName }) {
  const parcel = {
    trackingNumber: `PX-10000${parcels.length + 1}`,
    orderRefNumber,
    invoicePayment,
    cityName,
    transactionDate: new Date().toISOString(),
    transactionFee: 150,
    transactionTax: 24,
    transactionStatusHistory: [],
  };
  setStatus(parcel, 'Unbooked');
  parcels.push(parcel);
  return { trackingNumber: parcel.trackingNumber, orderStatus: 'UnBooked' };
}

const cities = ['Karachi', 'Lahore', 'Raiwind'].map((operationalCityName) => ({
  operationalCityName,
  isDeliveryCity: true,
}));

const answers = {
  'get-all-order': () => parcels.map((trackingResponse) => ({ trackingResponse })),
  'get-operational-city': () => cities,
  'get-merchant-address': () => [
    { addressCode: '001', addressType: 'Default Address', cityName: 'Lahore' },
  ],
  'create-order': book,
  'cancel-order': ({ trackingNumber }) => setStatus(find(trackingNumber), 'Cancelled'),
  'track-order': (_, tracking) => find(tracking),
  'save-shipper-advice': () => null,
  'get-shipper-advice': () => [],
};

/** Answers a request such as /services/integration/api/order/v1/track-order/PX-1. */
module.exports.answer = function answerPostex(path, body) {
  const [name, id] = path.split(/\/v\d\//)[1].split('/');
  return { statusCode: '200', statusMessage: 'OK', dist: answers[name](body, id) };
};

/** The last parcel has been lying at a hub for days. */
module.exports.forgetParcel = function forgetParcel() {
  const parcel = parcels.at(-1);
  setStatus(parcel, 'Arrived at Lahore');
  for (const event of parcel.transactionStatusHistory) {
    event.updatedAt = new Date(Date.parse(event.updatedAt) - 60 * 3600_000).toISOString();
  }
};

module.exports.failDelivery = function failDelivery() {
  const parcel = parcels.at(-1);
  setStatus(parcel, 'Attempt Made: CNA (Consignee Not Available)');
  setStatus(parcel, 'Delivery Under Review');
};

/** The last parcel was delivered long ago, and only a part of its money was paid out. */
module.exports.payInPart = function payInPart() {
  const parcel = parcels.at(-1);
  const daysAgo = (days) => new Date(Date.now() - days * 24 * 3600_000).toISOString();
  setStatus(parcel, 'Delivered');
  parcel.transactionDate = daysAgo(20);
  parcel.orderDeliveryDate = daysAgo(15);
  parcel.upfrontPaymentDate = daysAgo(2);
  parcel.upfrontPayment = 1000;
};
