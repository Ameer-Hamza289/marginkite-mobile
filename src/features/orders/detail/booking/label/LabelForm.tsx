import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { money } from '@/shared/format';
import { spacing } from '@/shared/theme';
import { BottomBar, Button, ErrorText, FigureRow, Footer } from '@/shared/ui';

import { useSubmit } from '../../actions/useSubmit';
import type { FormProps } from '../BookingForm';
import { summaryOf } from '../fields';
import { Issues } from '../Issues';
import type { Price, PriceRequest } from './api';
import { buyLabel, costOf } from './buyLabel';
import { LabelFieldRows } from './LabelFieldRows';
import { PriceList } from './PriceList';
import { useLabelForm } from './useLabelForm';

const noPrices = 'No carrier offers a price for this address. Check the postal code and country.';

/** What stops the next step, if anything: a slip in the fields, the carriers' refusal, or no prices. */
function problemOf(form: ReturnType<typeof useLabelForm>) {
  const slip = summaryOf(form.problems, 'No prices yet');
  if (slip) return slip;
  if (form.error) return form.error.message;
  if (form.prices && !form.prices.rates.length) return noPrices;
}

type StepsProps = {
  form: ReturnType<typeof useLabelForm>;
  submitting: { busy: boolean; disabled: boolean };
  attempts: number;
  onSeePrices: () => void;
  onBuy: (parcel: PriceRequest, agreed: Price) => void;
};

/** The next step, under the thumb: see the prices, then buy the one picked. */
function LabelSteps({ form, submitting, attempts, onSeePrices, onBuy }: StepsProps) {
  const { request, price, asking } = form;
  const { busy, disabled } = submitting;
  return (
    <BottomBar>
      <View style={styles.bar}>
        {/* The field itself may be off screen. A new key has each attempt read out. */}
        <ErrorText key={attempts} message={problemOf(form)} />
        {request && price ? (
          <>
            <Button
              label={`Buy label for ${costOf(price)}`}
              loading={busy}
              disabled={disabled}
              onPress={() => onBuy(request, price)}
            />
            <Button
              label="Get new prices"
              variant="quiet"
              loading={asking}
              disabled={disabled}
              onPress={onSeePrices}
            />
          </>
        ) : (
          <Button label="See prices" loading={asking} disabled={disabled} onPress={onSeePrices} />
        )}
      </View>
    </BottomBar>
  );
}

/** Buying a label takes two steps: the prices for this parcel first, then the one that is picked. */
export function LabelForm(props: FormProps) {
  const { context, courier, draft } = props;
  const { order, currency } = context;
  const form = useLabelForm(props);
  const { prices, price } = form;
  const { submit, busy, disabled } = useSubmit(context, form.isChanged);
  const [attempts, setAttempts] = useState(0);

  const seePrices = () => {
    setAttempts(attempts + 1);
    form.seePrices();
  };

  const buy = async (parcel: PriceRequest, agreed: Price) => {
    const purchase = { courierName: courier.name, request: parcel, price: agreed };
    const outcome = await submit(buyLabel(order, purchase));
    // Refused, perhaps as the price went up. The next try starts from what it costs now.
    if (outcome?.result === 'not-done') form.forgetPrices();
  };

  return (
    <>
      <Issues issues={draft.issues ?? []} />
      <LabelFieldRows fields={form.fields} problems={form.problems} onChange={form.change} />
      <FigureRow label="Collect on delivery" value={money(form.invoicePayment, currency)} large />
      {prices && price ? <PriceList prices={prices} chosen={price} onChoose={form.choose} /> : null}
      <Footer>
        <LabelSteps
          form={form}
          submitting={{ busy, disabled }}
          attempts={attempts}
          onSeePrices={seePrices}
          onBuy={(parcel, agreed) => void buy(parcel, agreed)}
        />
      </Footer>
    </>
  );
}

const styles = StyleSheet.create({
  bar: { gap: spacing.sm },
});
