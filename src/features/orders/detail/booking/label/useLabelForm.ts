import { useState } from 'react';

import type { FormProps } from '../BookingForm';
import type { Prices } from './api';
import { type LabelFields, labelFieldsOf, type LabelProblems, readLabelFields } from './fields';
import { usePrices } from './usePrices';

/** The price the person picked, else the one the store's own rule would take. */
function chosenFrom(prices: Prices | undefined, chosen: string | undefined) {
  const byKey = (wanted?: string) => prices?.rates.find(({ key }) => key === wanted);
  return byKey(chosen) ?? byKey(prices?.pick) ?? prices?.rates[0];
}

/** What is typed about the parcel, and the prices for exactly that. */
export function useLabelForm({ context, courier, draft, corrections, onCorrect }: FormProps) {
  const [prepared] = useState(() => labelFieldsOf(draft.payload));
  const [cityName, setCityName] = useState(prepared.cityName);
  const [problems, setProblems] = useState<LabelProblems>({});
  const [chosen, setChosen] = useState<string>();

  const fields: LabelFields = { ...prepared, ...corrections, cityName };
  const invoicePayment = Math.round(Math.max(0, context.order.order.outstanding) * 100) / 100;
  const read = readLabelFields(fields, prepared);
  const request =
    'parcel' in read
      ? { ...read.parcel, courier: courier.id, invoicePayment, invoiceCurrency: context.currency }
      : null;
  const { ask, forget, prices, error, asking } = usePrices(context.id, request);

  const seePrices = () => {
    setProblems('problems' in read ? read.problems : {});
    if (request) ask(request);
  };
  const change = (name: keyof LabelFields, value: string) =>
    name === 'cityName' ? setCityName(value) : onCorrect({ ...corrections, [name]: value });

  return {
    fields,
    problems,
    change,
    invoicePayment,
    request,
    seePrices,
    forgetPrices: forget,
    asking,
    error,
    prices,
    price: chosenFrom(prices, chosen),
    choose: setChosen,
    isChanged: Object.keys(corrections).length > 0 || cityName !== prepared.cityName,
  };
}
