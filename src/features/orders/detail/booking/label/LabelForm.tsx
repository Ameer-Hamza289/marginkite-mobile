import { useState } from 'react';
import { Keyboard } from 'react-native';

import { money } from '@/shared/format';
import { Button, ErrorText, FigureRow } from '@/shared/ui';

import { useSubmit } from '../../actions/useSubmit';
import type { FormProps } from '../BookingForm';
import { summaryOf } from '../fields';
import { Issues } from '../Issues';
import type { Price, PriceRequest } from './api';
import { buyLabel, costOf } from './buyLabel';
import { LabelFieldRows } from './LabelFieldRows';
import { PriceList } from './PriceList';
import { useLabelForm } from './useLabelForm';

/** Buying a label takes two steps: the prices for this parcel first, then the one that is picked. */
export function LabelForm(props: FormProps) {
  const { context, courier, draft } = props;
  const { order, currency } = context;
  const form = useLabelForm(props);
  const { request, prices, price } = form;
  const { submit, busy, disabled } = useSubmit(context);
  const [attempts, setAttempts] = useState(0);
  const problem = summaryOf(form.problems, 'No prices yet') ?? form.error?.message;

  const seePrices = () => {
    Keyboard.dismiss();
    setAttempts(attempts + 1);
    form.seePrices();
  };

  const buy = async (parcel: PriceRequest, agreed: Price) => {
    const purchase = { courierName: courier.name, request: parcel, price: agreed };
    const outcome = await submit(buyLabel(order, purchase, currency));
    // Refused, perhaps as the price went up. The next try starts from what it costs now.
    if (outcome?.result === 'not-done') form.forgetPrices();
  };

  return (
    <>
      <Issues issues={draft.issues ?? []} />
      <LabelFieldRows fields={form.fields} problems={form.problems} onChange={form.change} />
      <FigureRow label="Collect on delivery" value={money(form.invoicePayment, currency)} large />
      {/* The field itself may be off screen. A new key has each attempt read out. */}
      <ErrorText key={attempts} message={problem} />
      {request && prices && price ? (
        <>
          <PriceList prices={prices} chosen={price} onChoose={form.choose} />
          <Button
            label={`Buy label for ${costOf(price)}`}
            loading={busy}
            disabled={disabled}
            onPress={() => void buy(request, price)}
          />
          <Button
            label="Get new prices"
            variant="quiet"
            loading={form.asking}
            disabled={disabled}
            onPress={seePrices}
          />
        </>
      ) : (
        <Button label="See prices" loading={form.asking} disabled={disabled} onPress={seePrices} />
      )}
    </>
  );
}
